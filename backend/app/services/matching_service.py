from math import asin, cos, radians, sin, sqrt
import json
from pathlib import Path
from sqlalchemy import case, extract, func
from sqlalchemy.orm import Session

from app.models.provider import ApprovalStatus, Provider
from app.models.provider_score import ProviderScore
from app.models.review import Review
from app.models.service_request import ServiceRequest
from app.models.user import User
from app.models.quotation import Quotation
from app.models.service_appointment import ServiceAppointment, AppointmentStatus
from app.models.classification_log import ClassificationLog
from app.services.review_service import bayesian_rating, global_rating_prior

WEIGHTS = json.loads((Path(__file__).parents[1] / 'ranking' / 'weights.json').read_text())
PROFILES = {
    'balanced': WEIGHTS,
    'affordable': dict(zip(['rating', 'proximity', 'response', 'price', 'experience'], [.25, .15, .10, .40, .10])),
    'urgent': dict(zip(['rating', 'proximity', 'response', 'price', 'experience'], [.20, .30, .35, .05, .10])),
    'quality': dict(zip(['rating', 'proximity', 'response', 'price', 'experience'], [.40, .15, .10, .05, .30])),
}
for profile in PROFILES.values():
    if any(v < 0 for v in profile.values()) or abs(sum(profile.values()) - 1) > 1e-9:
        raise ValueError('Invalid ranking profile')
if set(WEIGHTS) != {'rating', 'proximity', 'response', 'price', 'experience'} or any(v < 0 for v in WEIGHTS.values()) or abs(sum(WEIGHTS.values()) - 1) > 1e-9:
    raise ValueError('Ranking weights must be nonnegative and sum to one')


def price_only(providers):
    return sorted(providers, key=lambda p: (p.hourly_rate is None, float(p.hourly_rate or 0), p.provider_id))


def _distance(lat1, lon1, lat2, lon2):
    if None in (lat1, lon1, lat2, lon2):
        return None
    d_lat, d_lon = radians(float(lat2) - float(lat1)), radians(float(lon2) - float(lon1))
    a = sin(d_lat / 2) ** 2 + cos(radians(float(lat1))) * cos(radians(float(lat2))) * sin(d_lon / 2) ** 2
    return 6371 * 2 * asin(sqrt(a))


class MatchingService:
    @staticmethod
    def match(db: Session, request: ServiceRequest, preference: str = 'balanced', sort: str = 'recommended') -> dict:
        weights = PROFILES[preference]
        if request.category_id is None:
            return {
                "requestId": request.request_id,
                "weights": WEIGHTS,
                "priceOnlyProviderIds": [],
                "providers": [],
            }
        query = db.query(Provider, User).join(User, User.user_id == Provider.provider_id).filter(
            Provider.approval_status == ApprovalStatus.APPROVED,
            User.account_status == "active",
        )
        if request.category_id:
            query = query.filter(Provider.service_categories.any(category_id=request.category_id))
        rows = query.all()
        latest = db.query(ClassificationLog).filter(ClassificationLog.request_id == request.request_id).order_by(ClassificationLog.classification_id.desc()).first()
        subcategory = (latest.output_json or {}).get('subcategory') if latest else None
        if subcategory and subcategory.get('id'):
            # Legacy category-only profiles stay eligible. Explicitly specialized
            # profiles must include the requested child category.
            rows = [(provider, user) for provider, user in rows if not any(c.parent_category_id == request.category_id for c in provider.service_categories) or any(c.category_id == subcategory['id'] for c in provider.service_categories)]
        provider_ids = [provider.provider_id for provider, _ in rows]
        if not provider_ids:
            return {"requestId": request.request_id, "weights": WEIGHTS, "priceOnlyProviderIds": [], "providers": []}

        review_stats = {
            provider_id: (float(rating or 0), int(count))
            for provider_id, rating, count in db.query(
                Review.reviewee_id, func.avg(Review.rating), func.count(Review.review_id)
            ).filter(Review.reviewee_id.in_(provider_ids)).group_by(Review.reviewee_id).all()
        }
        rating_prior = global_rating_prior(db)
        completed_jobs = {
            provider_id: int(count)
            for provider_id, count in db.query(
                ServiceRequest.selected_provider_id, func.count(ServiceRequest.request_id)
            ).filter(
                ServiceRequest.selected_provider_id.in_(provider_ids),
                ServiceRequest.status == "completed",
            ).group_by(ServiceRequest.selected_provider_id).all()
        }
        if db.get_bind().dialect.name == "sqlite":
            response_minutes = (
                func.julianday(Quotation.created_at)
                - func.julianday(ServiceRequest.created_at)
            ) * 1440
        else:
            response_minutes = extract(
                "epoch", Quotation.created_at - ServiceRequest.created_at
            ) / 60
        response_stats = {
            provider_id: round(float(minutes))
            for provider_id, minutes in db.query(
                Quotation.provider_id,
                func.avg(case((response_minutes < 0, 0), else_=response_minutes)),
            ).join(
                ServiceRequest, ServiceRequest.request_id == Quotation.request_id
            ).filter(
                Quotation.provider_id.in_(provider_ids),
                Quotation.created_at.isnot(None),
                ServiceRequest.created_at.isnot(None),
            ).group_by(Quotation.provider_id).all()
            if minutes is not None
        }
        existing_scores = {
            score.provider_id: score
            for score in db.query(ProviderScore).filter(
                ProviderScore.request_id == request.request_id,
                ProviderScore.provider_id.in_(provider_ids),
            ).all()
        }
        results = []
        busy = set()
        if request.preferred_date:
            busy = {row[0] for row in db.query(ServiceAppointment.provider_id).filter(
                ServiceAppointment.provider_id.in_(provider_ids),
                ServiceAppointment.status.in_([AppointmentStatus.BOOKED, AppointmentStatus.IN_PROGRESS]),
                func.date(ServiceAppointment.scheduled_at) == request.preferred_date,
                ServiceAppointment.request_id != request.request_id,
            ).all()}
        for provider, user in rows:
            if provider.provider_id in busy:
                continue
            rating, count = review_stats.get(provider.provider_id, (0.0, 0))
            ranked_rating = bayesian_rating(rating, count, rating_prior)
            completed_count = completed_jobs.get(provider.provider_id, 0)
            response_minutes_observed = response_stats.get(provider.provider_id)
            distance = _distance(request.latitude, request.longitude, provider.latitude, provider.longitude)
            if distance is not None and distance > float(provider.service_radius_km):
                continue
            components = {
                "rating": ranked_rating / 5,
                "proximity": 0.5 if distance is None else max(0, 1 - distance / max(float(provider.service_radius_km), 1)),
                "response": 0.5 if response_minutes_observed is None else max(0, min(1, 1 - response_minutes_observed / 240)),
                "price": 0.5 if provider.hourly_rate is None or not request.budget_max else max(0, 1 - float(provider.hourly_rate) / float(request.budget_max)),
                "experience": (min(1, (provider.experience_years or 0) / 20) + min(1, completed_count / 100)) / 2,
            }
            total = sum(components[k] * weights[k] for k in weights)
            results.append((total, provider, user, rating, count, distance, components))
        results.sort(key=lambda row: row[0], reverse=True)
        price_baseline = [provider.provider_id for provider in price_only([row[1] for row in results])[:20]]
        if sort == 'price':
            results.sort(key=lambda row: (row[1].hourly_rate is None, float(row[1].hourly_rate or 0), row[1].provider_id))
        response = []
        for rank, (total, provider, user, rating, count, distance, components) in enumerate(results[:20], 1):
            existing = existing_scores.get(provider.provider_id)
            score = existing or ProviderScore(request_id=request.request_id, provider_id=provider.provider_id)
            score.rating_score = components["rating"]
            score.distance_score = components["proximity"]
            score.response_time_score = components["response"]
            score.price_score = components["price"]
            score.experience_score = components["experience"]
            score.total_score, score.rank_position = total, rank
            score.score_explanation = {"weights": weights, "distanceKm": distance, "components": components, "preference": preference}
            db.add(score)
            response.append({"providerId": provider.provider_id, "name": user.full_name, "businessName": provider.business_name, "experienceYears": provider.experience_years, "rating": round(ranked_rating, 2), "averageRating": round(rating, 2) if count else None, "reviewCount": count, "verified": provider.approval_status == ApprovalStatus.APPROVED, "distanceKm": distance, "responseMinutes": provider.response_time_minutes, "hourlyRate": float(provider.hourly_rate) if provider.hourly_rate else None, "rank": rank, "score": {"total": total, **{k: v for k, v in components.items()}}})
            response[-1].update(rating=round(bayesian_rating(rating, count, rating_prior), 2), responseMinutes=response_stats.get(provider.provider_id), hourlyRate=float(provider.hourly_rate) if provider.hourly_rate is not None else None,
                                reasons=["Approved provider for this category", f"Ranked using {preference} preferences", f"{count} customer reviews", f"{completed_jobs.get(provider.provider_id, 0)} completed jobs"],
                                missingFactors=[name for name, missing in [('proximity', distance is None), ('response', provider.provider_id not in response_stats), ('price', provider.hourly_rate is None or not request.budget_max)] if missing],
                                availabilityStatus='No recorded booking on requested date; confirm with provider' if request.preferred_date else 'Date not specified')
        db.commit()
        return {"requestId": request.request_id, "weights": weights, "priceOnlyProviderIds": price_baseline, "providers": response}

