import json
from math import asin, cos, radians, sin, sqrt
from pathlib import Path
from fastapi import HTTPException
from sqlalchemy import case, extract, func
from sqlalchemy.orm import Session

from app.models.classification_log import ClassificationLog
from app.models.provider import ApprovalStatus, Provider
from app.models.provider_score import ProviderScore
from app.models.quotation import Quotation
from app.models.review import Review
from app.models.service_appointment import AppointmentStatus, ServiceAppointment
from app.models.service_category import ServiceCategory
from app.models.service_request import ServiceRequest
from app.models.user import User
from app.services.review_service import bayesian_rating, global_rating_prior

RANKING_VERSION = "weighted-ranking-v2"
WEIGHTS = json.loads((Path(__file__).parents[1] / "ranking" / "weights.json").read_text(encoding="utf-8"))
PROFILES = {
    "balanced": WEIGHTS,
    "affordable": dict(zip(["rating", "proximity", "response", "price", "experience"], [0.25, 0.15, 0.10, 0.40, 0.10])),
    "nearest": dict(zip(["rating", "proximity", "response", "price", "experience"], [0.20, 0.45, 0.15, 0.10, 0.10])),
    "urgent": dict(zip(["rating", "proximity", "response", "price", "experience"], [0.20, 0.30, 0.35, 0.05, 0.10])),
    "fastest": dict(zip(["rating", "proximity", "response", "price", "experience"], [0.20, 0.25, 0.40, 0.05, 0.10])),
    "quality": dict(zip(["rating", "proximity", "response", "price", "experience"], [0.40, 0.15, 0.10, 0.05, 0.30])),
    "highest_rated": dict(zip(["rating", "proximity", "response", "price", "experience"], [0.50, 0.15, 0.10, 0.05, 0.20])),
}
for _profile in PROFILES.values():
    if any(v < 0 for v in _profile.values()) or abs(sum(_profile.values()) - 1) > 1e-9:
        raise ValueError("Invalid ranking profile")
if (
    set(WEIGHTS) != {"rating", "proximity", "response", "price", "experience"}
    or any(v < 0 for v in WEIGHTS.values())
    or abs(sum(WEIGHTS.values()) - 1) > 1e-9
):
    raise ValueError("Ranking weights must be nonnegative and sum to one")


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
    def match(db: Session, request: ServiceRequest, preference: str = "balanced", sort: str = "recommended") -> dict:
        if preference not in PROFILES:
            raise HTTPException(422, f"Unsupported matching preference '{preference}'")
        weights = PROFILES[preference]

        if request.category_id is None:
            return {
                "requestId": request.request_id,
                "preference": preference,
                "rankingVersion": RANKING_VERSION,
                "matchingStatus": "classification_unresolved",
                "weights": weights,
                "priceOnlyProviderIds": [],
                "providers": [],
            }

        latest = (
            db.query(ClassificationLog)
            .filter(ClassificationLog.request_id == request.request_id)
            .order_by(ClassificationLog.classification_id.desc())
            .first()
        )
        if latest and latest.decision_state in {"out_of_scope", "unsupported_service"}:
            return {
                "requestId": request.request_id,
                "preference": preference,
                "rankingVersion": RANKING_VERSION,
                "matchingStatus": latest.decision_state,
                "weights": weights,
                "priceOnlyProviderIds": [],
                "providers": [],
            }

        category_row = db.get(ServiceCategory, request.category_id)
        if not category_row or not category_row.is_active:
            return {
                "requestId": request.request_id,
                "preference": preference,
                "rankingVersion": RANKING_VERSION,
                "matchingStatus": "category_inactive",
                "weights": weights,
                "priceOnlyProviderIds": [],
                "providers": [],
            }

        rows = (
            db.query(Provider, User)
            .join(User, User.user_id == Provider.provider_id)
            .filter(
                Provider.approval_status == ApprovalStatus.APPROVED,
                User.account_status == "active",
                Provider.service_categories.any(category_id=request.category_id),
            )
            .order_by(Provider.provider_id.asc())
            .all()
        )

        subcategory = (latest.output_json or {}).get("subcategory") if latest else None
        if isinstance(subcategory, dict) and subcategory.get("id"):
            # Legacy category-only profiles stay eligible; specialized profiles must support the requested child category.
            rows = [
                (provider, user)
                for provider, user in rows
                if not any(c.parent_category_id == request.category_id for c in provider.service_categories)
                or any(c.category_id == subcategory["id"] for c in provider.service_categories)
            ]

        provider_ids = [provider.provider_id for provider, _ in rows]
        if not provider_ids:
            db.query(ProviderScore).filter(ProviderScore.request_id == request.request_id).delete(synchronize_session=False)
            db.commit()
            return {
                "requestId": request.request_id,
                "preference": preference,
                "rankingVersion": RANKING_VERSION,
                "matchingStatus": "no_eligible_providers",
                "weights": weights,
                "priceOnlyProviderIds": [],
                "providers": [],
            }

        review_stats = {
            provider_id: (float(rating or 0), int(count))
            for provider_id, rating, count in db.query(
                Review.reviewee_id, func.avg(Review.rating), func.count(Review.review_id)
            )
            .filter(Review.reviewee_id.in_(provider_ids))
            .group_by(Review.reviewee_id)
            .all()
        }
        rating_prior = global_rating_prior(db)
        completed_jobs = {
            provider_id: int(count)
            for provider_id, count in db.query(
                ServiceRequest.selected_provider_id, func.count(ServiceRequest.request_id)
            )
            .filter(
                ServiceRequest.selected_provider_id.in_(provider_ids),
                ServiceRequest.status == "completed",
            )
            .group_by(ServiceRequest.selected_provider_id)
            .all()
        }
        if db.get_bind().dialect.name == "sqlite":
            response_minutes_expr = (func.julianday(Quotation.created_at) - func.julianday(ServiceRequest.created_at)) * 1440
        else:
            response_minutes_expr = extract("epoch", Quotation.created_at - ServiceRequest.created_at) / 60

        response_stats = {
            provider_id: round(float(minutes))
            for provider_id, minutes in db.query(
                Quotation.provider_id,
                func.avg(case((response_minutes_expr < 0, 0), else_=response_minutes_expr)),
            )
            .join(ServiceRequest, ServiceRequest.request_id == Quotation.request_id)
            .filter(
                Quotation.provider_id.in_(provider_ids),
                Quotation.created_at.isnot(None),
                ServiceRequest.created_at.isnot(None),
            )
            .group_by(Quotation.provider_id)
            .all()
            if minutes is not None
        }
        existing_scores = {
            score.provider_id: score
            for score in db.query(ProviderScore)
            .filter(ProviderScore.request_id == request.request_id)
            .all()
        }

        busy: set[int] = set()
        if request.preferred_date:
            busy = {
                row[0]
                for row in db.query(ServiceAppointment.provider_id)
                .filter(
                    ServiceAppointment.provider_id.in_(provider_ids),
                    ServiceAppointment.status.in_([AppointmentStatus.BOOKED, AppointmentStatus.IN_PROGRESS]),
                    func.date(ServiceAppointment.scheduled_at) == request.preferred_date,
                    ServiceAppointment.request_id != request.request_id,
                )
                .all()
            }

        results = []
        for provider, user in rows:
            if provider.provider_id in busy:
                continue
            rating, count = review_stats.get(provider.provider_id, (0.0, 0))
            bayesian_val = bayesian_rating(rating, count, rating_prior)
            completed_count = completed_jobs.get(provider.provider_id, 0)
            response_minutes_observed = response_stats.get(provider.provider_id)
            distance = _distance(request.latitude, request.longitude, provider.latitude, provider.longitude)
            if distance is not None and distance > float(provider.service_radius_km):
                continue

            components = {
                "rating": bayesian_val / 5,
                "proximity": 0.5 if distance is None else max(0.0, 1.0 - distance / max(float(provider.service_radius_km), 1.0)),
                "response": 0.5 if response_minutes_observed is None else max(0.0, min(1.0, 1.0 - response_minutes_observed / 240.0)),
                "price": 0.5 if provider.hourly_rate is None or not request.budget_max else max(0.0, 1.0 - float(provider.hourly_rate) / float(request.budget_max)),
                "experience": (min(1.0, (provider.experience_years or 0) / 20.0) + min(1.0, completed_count / 100.0)) / 2.0,
            }
            total = sum(components[k] * weights[k] for k in weights)
            results.append((total, provider, user, rating, bayesian_val, count, distance, components))

        # Deterministic ordering with explicit tie-breakers.
        results.sort(key=lambda row: (-round(row[0], 9), -round(row[7]["rating"], 9), row[1].provider_id))
        price_baseline = [provider.provider_id for provider in price_only([row[1] for row in results])[:20]]

        top_weighted = results[:20]
        kept_ids = {row[1].provider_id for row in top_weighted}
        for stale_pid in set(existing_scores) - kept_ids:
            db.delete(existing_scores[stale_pid])

        score_rank_by_id: dict[int, int] = {}
        for weighted_rank, (total, provider, _user, _rating, _bay, _count, distance, components) in enumerate(top_weighted, 1):
            score_rank_by_id[provider.provider_id] = weighted_rank
            score = existing_scores.get(provider.provider_id) or ProviderScore(
                request_id=request.request_id, provider_id=provider.provider_id
            )
            score.rating_score = components["rating"]
            score.distance_score = components["proximity"]
            score.response_time_score = components["response"]
            score.price_score = components["price"]
            score.experience_score = components["experience"]
            score.total_score, score.rank_position = total, weighted_rank
            score.score_explanation = {
                "rankingVersion": RANKING_VERSION,
                "weights": weights,
                "distanceKm": round(distance, 2) if distance is not None else None,
                "components": components,
                "preference": preference,
            }
            db.add(score)
        db.commit()

        display_rows = list(top_weighted)
        if sort == "price":
            display_rows.sort(
                key=lambda row: (row[1].hourly_rate is None, float(row[1].hourly_rate or 0), row[1].provider_id)
            )
        elif sort == "distance":
            display_rows.sort(
                key=lambda row: (row[6] is None, float(row[6] or 0), row[1].provider_id)
            )

        response = []
        for display_idx, (total, provider, user, rating, bayesian_val, count, distance, components) in enumerate(display_rows, 1):
            resp_mins = response_stats.get(provider.provider_id)
            missing_factors = [
                name
                for name, missing in (
                    ("proximity", distance is None),
                    ("response", resp_mins is None),
                    ("price", provider.hourly_rate is None or not request.budget_max),
                )
                if missing
            ]
            reasons = [f"Approved provider for {category_row.category_name}"]
            if distance is not None:
                reasons.append(f"Within service radius ({round(distance, 1)} km away)")
            if count > 0:
                reasons.append(f"{round(rating, 1)}★ across {count} verified reviews")
            if completed_jobs.get(provider.provider_id, 0) > 0:
                reasons.append(f"{completed_jobs[provider.provider_id]} completed jobs")
            if resp_mins is not None:
                reasons.append(f"Average quotation response ~{resp_mins} min")
            if provider.hourly_rate is not None and request.budget_max and float(provider.hourly_rate) <= float(request.budget_max):
                reasons.append("Hourly rate fits your budget")
            if not request.preferred_date:
                avail_status = "Date not specified"
            else:
                avail_status = "No recorded booking on requested date; confirm with provider"

            response.append(
                {
                    "providerId": provider.provider_id,
                    "name": user.full_name,
                    "businessName": provider.business_name,
                    "experienceYears": provider.experience_years,
                    "rating": round(bayesian_val, 2),
                    "averageRating": round(rating, 2) if count else None,
                    "reviewCount": count,
                    "verified": provider.approval_status == ApprovalStatus.APPROVED,
                    "distanceKm": round(distance, 2) if distance is not None else None,
                    "responseMinutes": resp_mins,
                    "hourlyRate": float(provider.hourly_rate) if provider.hourly_rate is not None else None,
                    "rank": display_idx,
                    "weightedRank": score_rank_by_id[provider.provider_id],
                    "score": {"total": round(total, 4), **{k: round(v, 4) for k, v in components.items()}},
                    "reasons": reasons,
                    "missingFactors": missing_factors,
                    "availabilityStatus": avail_status,
                }
            )

        return {
            "requestId": request.request_id,
            "preference": preference,
            "rankingVersion": RANKING_VERSION,
            "matchingStatus": "ok" if response else "no_eligible_providers",
            "weights": weights,
            "priceOnlyProviderIds": price_baseline,
            "providers": response,
        }
