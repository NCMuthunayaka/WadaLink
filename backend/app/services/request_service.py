from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.classification_log import ClassificationLog, ClassificationStatus
from app.models.notification import DeliveryStatus, Notification, NotificationChannel
from app.models.quotation import Quotation, QuotationStatus
from app.models.service_category import ServiceCategory
from app.models.service_request import RequestStatus, ServiceRequest, UrgencyLevel
from app.models.service_appointment import AppointmentStatus, ServiceAppointment
from app.models.user import User
from app.models.ai_review import LabeledRequest, UnmatchedRequest, ReviewQueueStatus
from app.ai.groq_classifier import scrub_pii
from app.schemas.request_api import RequestUpdate, request_response

_CANCELLABLE = (RequestStatus.OPEN, RequestStatus.ASSIGNED)

# (payload field, model column)
_SIMPLE_FIELDS = (
    ("title", "title"),
    ("description", "description"),
    ("address", "address"),
    ("preferredDate", "preferred_date"),
    ("preferredTimeSlot", "preferred_time_slot"),
    ("latitude", "latitude"),
    ("longitude", "longitude"),
    ("budgetMin", "budget_min"),
    ("budgetMax", "budget_max"),
)
# Edits to these fields count as user feedback for the AI classification log.
_CLASSIFICATION_FIELDS = ("categoryId", "urgency", "title", "description")


def _get_own(db: Session, user: User, request_id: int) -> ServiceRequest:
    request = db.get(ServiceRequest, request_id)
    if request is None or request.customer_id != user.user_id:
        raise HTTPException(status_code=404, detail="Request not found")
    return request


def _require_active_category(db: Session, category_id: int) -> ServiceCategory:
    category = db.get(ServiceCategory, category_id)
    if category is None or not category.is_active or category.parent_category_id is not None:
        raise HTTPException(status_code=400, detail="Invalid category")
    return category


def list_own(
    db: Session,
    user: User,
    request_status: RequestStatus | None = None,
    limit: int | None = None,
    offset: int = 0,
) -> list[dict]:
    query = db.query(ServiceRequest).filter(ServiceRequest.customer_id == user.user_id)
    if request_status is not None:
        query = query.filter(ServiceRequest.status == request_status)
    query = query.order_by(ServiceRequest.created_at.desc(), ServiceRequest.request_id.desc())
    if offset:
        query = query.offset(offset)
    if limit is not None:
        query = query.limit(limit)
    return [request_response(row) for row in query.all()]


def update_request(db: Session, user: User, request_id: int, payload: RequestUpdate) -> dict:
    request = _get_own(db, user, request_id)
    if request.status != RequestStatus.OPEN:
        raise HTTPException(status_code=409, detail="Only open requests may be edited")

    data = payload.model_dump(exclude_unset=True)
    if not data:
        return request_response(request)

    # Validate everything before changing anything.
    if data.get("categoryId") is not None:
        _require_active_category(db, data["categoryId"])
    new_min = data.get("budgetMin", request.budget_min)
    new_max = data.get("budgetMax", request.budget_max)
    if new_min is not None and new_max is not None and Decimal(new_min) > Decimal(new_max):
        raise HTTPException(status_code=422, detail="budgetMin cannot be greater than budgetMax")

    prev_values = {
        "categoryId": request.category_id,
        "urgency": request.urgency.value,
        "title": request.title,
        "description": request.description,
    }

    if "categoryId" in data:
        request.category_id = data["categoryId"]
    for field, column in _SIMPLE_FIELDS:
        if field in data:
            setattr(request, column, data[field])
    if "urgency" in data:
        request.urgency = UrgencyLevel(data["urgency"])

    changed_fields = {
        field for field in _CLASSIFICATION_FIELDS
        if field in data and (
            (field == "urgency" and request.urgency.value != prev_values["urgency"])
            or (field != "urgency" and getattr(request, "category_id" if field == "categoryId" else field) != prev_values[field])
        )
    }

    if changed_fields:
        from app.ai.context import normalize, urgency_assessment
        from app.ai.pipeline import category_guidance
        from app.services.classification_service import ClassificationService
        from app.services.estimate_service import historical_estimate

        category = db.get(ServiceCategory, request.category_id) if request.category_id else None
        combined_text = normalize(f"{request.title or ''} {request.description or ''}")
        scrubbed_text = scrub_pii(combined_text)
        hazard = urgency_assessment(combined_text)

        if "categoryId" in changed_fields:
            previous = (
                db.query(ClassificationLog)
                .filter(ClassificationLog.request_id == request_id)
                .order_by(ClassificationLog.classification_id.desc())
                .first()
            )
            details = {
                **hazard,
                **category_guidance(category.category_name if category else None),
                **historical_estimate(db, category.category_id if category else None),
                "customerUrgency": request.urgency.value,
                "decisionState": "manual_selection",
                "mechanism": "manual_selection",
                "confidenceKind": "manual_customer_selection",
                "confidenceLabel": "Customer selected" if category else "More information required",
                "clarificationReset": "description" in changed_fields,
                "reason": "Category updated by customer.",
            }
            db.add(
                ClassificationLog(
                    request=request,
                    category=category,
                    predicted_urgency=UrgencyLevel(hazard["suggestedUrgency"]),
                    model_name="manual",
                    model_version=ClassificationService.pipeline.taxonomy_version,
                    layer="user",
                    decision_state="manual_selection",
                    mechanism="manual_selection",
                    layers_attempted=[{"layer": "user", "outcome": "manual_edit"}],
                    taxonomy_version=ClassificationService.pipeline.taxonomy_version,
                    policy_version=ClassificationService.pipeline.policy_version,
                    confidence_score=0.0,
                    input_text=scrubbed_text,
                    status=ClassificationStatus.SUCCESS if category else ClassificationStatus.FALLBACK,
                    output_json=details,
                )
            )
            if category:
                for item in db.query(UnmatchedRequest).filter(UnmatchedRequest.request_id == request_id, UnmatchedRequest.status == "pending").all():
                    item.status = "resolved"
                pending = db.query(LabeledRequest).filter(LabeledRequest.request_id == request_id, LabeledRequest.status == ReviewQueueStatus.PENDING).first()
                if pending is None:
                    pending = LabeledRequest(
                        request_id=request_id,
                        input_text=scrubbed_text,
                        suggested_category=category.category_name,
                        confidence=0.0,
                        status=ReviewQueueStatus.PENDING,
                    )
                    db.add(pending)
                else:
                    pending.input_text = scrubbed_text
                    pending.suggested_category = category.category_name
                    pending.confidence = 0.0
                pending.feedback_details = {
                    "provenance": "customer_edit",
                    "originalClassificationId": previous.classification_id if previous else None,
                    "originalSource": previous.layer if previous else None,
                    "originalCategoryId": previous.category_id if previous else None,
                }
        elif {"title", "description"} & changed_fields and request.category_id is None:
            log = ClassificationService.classify_request(db, request, commit=False)
            if log is not None:
                log.output_json = dict(log.output_json or {}, clarificationReset="description" in changed_fields)
        else:
            details = {
                **hazard,
                **category_guidance(category.category_name if category else None),
                **historical_estimate(db, category.category_id if category else None),
                "customerUrgency": request.urgency.value,
                "decisionState": "manual_selection" if category else "needs_clarification",
                "mechanism": "request_update",
                "clarificationReset": "description" in changed_fields,
                "reason": "Request details updated.",
            }
            db.add(
                ClassificationLog(
                    request=request,
                    category=category,
                    predicted_urgency=UrgencyLevel(hazard["suggestedUrgency"]),
                    model_name="manual",
                    model_version=ClassificationService.pipeline.taxonomy_version,
                    layer="user",
                    decision_state=details["decisionState"],
                    mechanism="request_update",
                    confidence_score=0.0,
                    input_text=scrubbed_text,
                    status=ClassificationStatus.SUCCESS if category else ClassificationStatus.FALLBACK,
                    output_json=details,
                )
            )

    db.commit()
    db.refresh(request)
    return request_response(request)


def cancel_request(db: Session, user: User, request_id: int, reason: str | None = None) -> dict:
    request = _get_own(db, user, request_id)
    if request.status == RequestStatus.CANCELLED:
        raise HTTPException(status_code=409, detail="Request is already cancelled")
    if request.status not in _CANCELLABLE:
        raise HTTPException(
            status_code=409, detail="Only open or assigned requests can be cancelled"
        )

    # Providers who still have a stake in this request: those with a pending
    # or accepted quotation, plus the selected provider.
    recipients = {
        row[0]
        for row in db.query(Quotation.provider_id).filter(
            Quotation.request_id == request.request_id,
            Quotation.status.in_((QuotationStatus.SUBMITTED, QuotationStatus.ACCEPTED)),
        )
    }
    if request.selected_provider_id is not None:
        recipients.add(request.selected_provider_id)

    request.status = RequestStatus.CANCELLED
    appointment = (
        db.query(ServiceAppointment)
        .filter(ServiceAppointment.request_id == request.request_id)
        .with_for_update()
        .first()
    )
    if appointment is not None:
        appointment.status = AppointmentStatus.CANCELLED
        appointment.cancellation_reason = reason

    message = "The customer cancelled this request."
    if reason:
        message += f" Reason: {reason}"
    for provider_id in sorted(recipients):
        db.add(
            Notification(
                user_id=provider_id,
                related_request_id=request.request_id,
                event_type="request_cancelled",
                title="Service request cancelled",
                message=message,
                channel=NotificationChannel.IN_APP,
                delivery_status=DeliveryStatus.PENDING,
            )
        )

    db.commit()
    db.refresh(request)
    return request_response(request)
