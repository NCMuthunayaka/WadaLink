from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.ai.context import normalize
from app.core.database import get_db
from app.core.dependencies import require_role
from app.models.classification_log import ClassificationLog
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import User
from app.schemas.classification import ClassificationResponse
from app.services.classification_service import ClassificationService

router = APIRouter(prefix="/requests", tags=["AI Classification"])


class ClarificationAnswer(BaseModel):
    answer: str = Field(min_length=2, max_length=1000)


class ClassificationFeedback(BaseModel):
    categoryId: int
    subcategoryId: int | None = None


@router.post("/{request_id}/classification/feedback", response_model=ClassificationResponse)
def feedback(
    request_id: int,
    payload: ClassificationFeedback,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("customer")),
):
    from app.models.ai_review import LabeledRequest, ReviewQueueStatus, UnmatchedRequest
    from app.models.service_category import ServiceCategory

    request = (
        db.query(ServiceRequest)
        .filter(ServiceRequest.request_id == request_id, ServiceRequest.customer_id == user.user_id)
        .with_for_update()
        .first()
    )
    if request is None:
        raise HTTPException(404, "Request not found")
    if request.status != RequestStatus.OPEN:
        raise HTTPException(409, "Only open requests accept classification feedback")
    category = db.get(ServiceCategory, payload.categoryId)
    if not category or not category.is_active or category.parent_category_id is not None:
        raise HTTPException(422, "Choose an active main category")
    child = db.get(ServiceCategory, payload.subcategoryId) if payload.subcategoryId else None
    if payload.subcategoryId and (not child or not child.is_active or child.parent_category_id != category.category_id):
        raise HTTPException(422, "Subcategory must belong to the selected category")

    previous = (
        db.query(ClassificationLog)
        .filter(ClassificationLog.request_id == request_id)
        .order_by(ClassificationLog.classification_id.desc())
        .first()
    )
    original_id = previous.classification_id if previous else None
    request.category_id = category.category_id
    log = ClassificationService.classify_request(db, request, manual_category=True, commit=False)
    log.output_json = dict(
        log.output_json or {},
        originalClassificationId=original_id,
        subcategory={
            "id": child.category_id,
            "name": child.category_name,
            "confidence": 0.0,
            "confidenceKind": "customer_selection",
            "registered": True,
        }
        if child
        else None,
    )

    scrubbed_text = ClassificationService._scrub_pii(normalize(f"{request.title or ''} {request.description or ''}"))
    pending = (
        db.query(LabeledRequest)
        .filter(LabeledRequest.request_id == request_id, LabeledRequest.status == ReviewQueueStatus.PENDING)
        .first()
    )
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
        "provenance": "customer_confirmation_or_correction",
        "originalClassificationId": original_id,
        "subcategoryId": child.category_id if child else None,
        "subcategory": child.category_name if child else None,
        "modelVersion": previous.model_version if previous else None,
        "originalSource": previous.layer if previous else None,
        "originalMechanism": previous.mechanism if previous else None,
        "originalCategoryId": previous.category_id if previous else None,
        "originalConfidence": float(previous.confidence_score or 0) if previous else None,
        "customerConfirmed": previous is not None and previous.category_id == category.category_id,
    }
    for unmatched in (
        db.query(UnmatchedRequest)
        .filter(UnmatchedRequest.request_id == request_id, UnmatchedRequest.status == "pending")
        .all()
    ):
        unmatched.status = "resolved"

    db.commit()
    return ClassificationService.response(log)


@router.post("/{request_id}/clarify", response_model=ClassificationResponse)
def clarify(
    request_id: int,
    payload: ClarificationAnswer,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("customer")),
):
    request = (
        db.query(ServiceRequest)
        .filter(ServiceRequest.request_id == request_id, ServiceRequest.customer_id == user.user_id)
        .with_for_update()
        .first()
    )
    if request is None:
        raise HTTPException(404, "Request not found")
    if request.status != RequestStatus.OPEN:
        raise HTTPException(409, "Only open requests can be clarified")

    logs = (
        db.query(ClassificationLog)
        .filter(ClassificationLog.request_id == request_id)
        .order_by(ClassificationLog.classification_id)
        .all()
    )
    answers: list[str] = []
    questions: list[str] = []
    for row in logs:
        out = row.output_json or {}
        if out.get("clarificationReset"):
            answers = []
            questions = []
        if out.get("clarificationAnswers"):
            answers = list(out["clarificationAnswers"])
        clar = out.get("clarification")
        if isinstance(clar, dict) and clar.get("question"):
            questions.append(clar["question"])

    max_attempts = int(ClassificationService.pipeline.thresholds.get("clarification_max_attempts", 2))
    if len(answers) >= max_attempts:
        raise HTTPException(409, "Clarification limit reached. Choose a category manually or wait for review.")

    answer = ClassificationService._scrub_pii(payload.answer.strip())
    if not answer:
        raise HTTPException(422, "Please describe the problem")

    answers = answers + [answer]
    combined_context = request.description + "\nAdditional information: " + "; ".join(answers)
    log = ClassificationService.classify_request(db, request, context=combined_context, commit=False)

    details = dict(
        log.output_json or {},
        clarificationAnswers=answers,
        clarificationAttempts=len(answers),
        previousQuestions=questions,
    )
    if len(answers) >= max_attempts and details.get("decisionState") == "needs_clarification":
        details.pop("clarification", None)
        details["clarificationExhausted"] = True
        details["reason"] = (
            "Could not resolve automatically after clarification. Please select a category manually or submit for review."
        )
    log.output_json = details
    db.commit()
    return ClassificationService.response(log)


@router.post("/{request_id}/classify", response_model=ClassificationResponse)
def classify_request(
    request_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("customer")),
):
    request = db.get(ServiceRequest, request_id)
    if request is None or request.customer_id != user.user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service request not found")
    if request.status != RequestStatus.OPEN:
        raise HTTPException(status_code=409, detail="Only open requests can be reclassified")
    return ClassificationService.response(ClassificationService.classify_request(db, request))


@router.get("/{request_id}/classification", response_model=ClassificationResponse)
def get_classification(
    request_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("customer")),
):
    request = db.get(ServiceRequest, request_id)
    if request is None or request.customer_id != user.user_id:
        raise HTTPException(status_code=404, detail="Request not found")
    log = (
        db.query(ClassificationLog)
        .filter(ClassificationLog.request_id == request_id)
        .order_by(ClassificationLog.created_at.desc(), ClassificationLog.classification_id.desc())
        .first()
    )
    if log is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No classification exists for this request")
    return ClassificationService.response(log)
