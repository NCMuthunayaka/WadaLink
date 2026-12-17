"""Descriptive history, not predictive pricing or confirmed quotations."""
from app.models.quotation import Quotation, QuotationStatus
from app.models.service_request import ServiceRequest, RequestStatus


def historical_estimate(db, category_id):
    result = {'currency': 'LKR', 'costRange': None, 'durationHours': None, 'estimateStatus': 'unavailable',
              'estimateReason': 'Insufficient verified historical evidence; request a provider quotation.'}
    if category_id is None:
        return result
    rows = db.query(Quotation).join(ServiceRequest, ServiceRequest.request_id == Quotation.request_id).filter(
        ServiceRequest.category_id == category_id, ServiceRequest.status == RequestStatus.COMPLETED,
        Quotation.status == QuotationStatus.ACCEPTED,
        Quotation.provider_id == ServiceRequest.selected_provider_id,
    ).order_by(Quotation.created_at.desc()).limit(100).all()
    result['estimateSampleSize'] = len(rows)
    if len(rows) < 10:
        return result
    prices = sorted(float(r.proposed_price) for r in rows)
    result.update(costRange={'min': prices[int((len(prices)-1)*.25)], 'max': prices[int((len(prices)-1)*.75)]},
                  estimateStatus='historical', estimateReason=f'Middle 50% of {len(rows)} accepted quotations for completed jobs in this category. Scope varies; this is not a quotation or a prediction. Duration is unavailable without verified timing records.')
    return result
