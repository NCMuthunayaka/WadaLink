from datetime import datetime, timezone, timedelta
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.groq_classifier import scrub_pii
from app.ai.retrieval import canonical, invalidate_retrieval_cache
from app.core.database import get_db
from app.core.dependencies import require_role
from app.models.admin_log import AdminLog
from app.models.ai_review import CategoryProposal, LabeledRequest, ReviewQueueStatus, UnmatchedRequest
from app.models.classification_log import ClassificationLog, ClassificationStatus
from app.models.notification import Notification
from app.models.service_category import ServiceCategory
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import User
from app.services.classification_service import ClassificationService


class ReviewDecision(BaseModel):
    category: str | None = None
    reason: str | None = None
    subcategoryId: int | None = None


class ProposalCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = None


class UnmatchedDecision(BaseModel):
    decision: Literal["assign", "close", "propose"]
    categoryId: int | None = None
    proposalName: str | None = None
    reason: str | None = None


router = APIRouter(prefix="/admin/ai", tags=["AI Administration"])


def _normalized_key(text: str) -> str:
    return " ".join(scrub_pii(text).casefold().split())


@router.get("/review-queue")
def review_queue(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    return [
        {
            "id": item.labeled_id,
            "requestId": item.request_id,
            "text": item.input_text,
            "suggestedCategory": item.suggested_category,
            "confidence": item.confidence,
            "status": item.status,
            "feedbackDetails": item.feedback_details,
        }
        for item in db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.PENDING).all()
    ]


@router.get("/stats")
def review_stats(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    return {
        "pendingReviews": db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.PENDING).count(),
        "approvedReviews": db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.APPROVED).count(),
        "rejectedReviews": db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.REJECTED).count(),
        "pendingCategoryProposals": db.query(CategoryProposal).filter(CategoryProposal.status == ReviewQueueStatus.PENDING).count(),
        "pendingUnmatchedRequests": db.query(UnmatchedRequest).filter(UnmatchedRequest.status == "pending").count(),
    }


@router.get("/unmatched-requests")
def unmatched_requests(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
    offset: int = 0,
    limit: int = 100,
    search: str = "",
):
    query = db.query(UnmatchedRequest).filter(UnmatchedRequest.status == "pending")
    if search:
        query = query.filter(UnmatchedRequest.input_text.ilike("%" + search[:200] + "%"))
    rows = (
        query.order_by(UnmatchedRequest.created_at.asc(), UnmatchedRequest.unmatched_id.asc())
        .offset(max(0, offset))
        .limit(max(1, min(100, limit)))
        .all()
    )
    return [
        {
            "id": item.unmatched_id,
            "requestId": item.request_id,
            "text": item.input_text,
            "reason": item.reason,
            "unsupported": (item.reason or "").lower().startswith("unsupported") or "not available yet" in (item.reason or "").lower(),
            "createdAt": item.created_at,
        }
        for item in rows
    ]


@router.post("/unmatched-requests/{item_id}/review")
def review_unmatched_request(
    item_id: int,
    payload: UnmatchedDecision,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    item = (
        db.query(UnmatchedRequest)
        .filter(UnmatchedRequest.unmatched_id == item_id)
        .with_for_update()
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Unmatched request not found")
    if item.status != "pending":
        raise HTTPException(status_code=409, detail="Unmatched request was already reviewed")

    request = db.get(ServiceRequest, item.request_id)
    if request is None:
        raise HTTPException(status_code=404, detail="Service request not found")

    category = None
    subcategory = None
    if payload.decision == "assign":
        if payload.categoryId is None:
            raise HTTPException(status_code=422, detail="Choose an active category")
        category = db.get(ServiceCategory, payload.categoryId)
        if category is None or not category.is_active:
            raise HTTPException(status_code=422, detail="Choose an active category")
        if category.parent_category_id:
            subcategory = category
            category = db.get(ServiceCategory, category.parent_category_id)
            if not category or not category.is_active:
                raise HTTPException(422, "Parent category must be active")

        key = _normalized_key(item.input_text)
        target_canon = canonical(category.category_name)
        existing_approved = db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.APPROVED).all()
        if any(_normalized_key(peer.input_text) == key and canonical(peer.suggested_category) != target_canon for peer in existing_approved):
            raise HTTPException(409, "Conflicting approved label exists; resolve the conflict in Training Data first")

        request.category_id = category.category_id
        from app.ai.context import urgency_assessment
        from app.ai.pipeline import category_guidance

        hazard = urgency_assessment(item.input_text)
        db.add(
            ClassificationLog(
                request_id=request.request_id,
                category_id=category.category_id,
                predicted_urgency=request.urgency,
                model_name="admin-review",
                model_version="admin-review",
                layer="admin",
                decision_state="classified",
                mechanism="admin_review",
                taxonomy_version=ClassificationService.pipeline.taxonomy_version,
                policy_version=ClassificationService.pipeline.policy_version,
                confidence_score=0.0,
                input_text=item.input_text,
                output_json={
                    **hazard,
                    **category_guidance(category.category_name),
                    "categories": [],
                    "reason": "Category assigned during admin review.",
                    "subcategory": {
                        "id": subcategory.category_id,
                        "name": subcategory.category_name,
                        "confidence": 0.0,
                        "confidenceKind": "admin_review",
                        "registered": True,
                    }
                    if subcategory
                    else None,
                },
                status=ClassificationStatus.SUCCESS,
            )
        )
        labeled = (
            db.query(LabeledRequest)
            .filter(LabeledRequest.request_id == request.request_id)
            .order_by(LabeledRequest.created_at.desc())
            .first()
        )
        if labeled is None:
            labeled = LabeledRequest(
                request_id=request.request_id,
                input_text=item.input_text,
                suggested_category=category.category_name,
                confidence=0.0,
            )
        labeled.suggested_category = category.category_name
        labeled.confidence = 0.0
        labeled.status = ReviewQueueStatus.APPROVED
        labeled.reviewed_by = admin.user_id
        labeled.feedback_details = dict(
            labeled.feedback_details or {},
            provenance="admin_unmatched_review",
            subcategoryId=subcategory.category_id if subcategory else None,
            subcategory=subcategory.category_name if subcategory else None,
        )
        db.add(labeled)
        item.status = "resolved"
        notification_title = "Service request reviewed"
        notification_message = f'Your request is now categorized as "{category.category_name}" and can be matched with providers.'
    elif payload.decision == "propose":
        name = (payload.proposalName or "").strip()
        if len(name) < 2:
            raise HTTPException(status_code=422, detail="Enter a proposed category name (at least 2 characters)")
        if (
            db.query(CategoryProposal).filter(func.lower(CategoryProposal.name) == name.lower()).first()
            or db.query(ServiceCategory).filter(func.lower(ServiceCategory.category_name) == name.lower()).first()
        ):
            raise HTTPException(status_code=409, detail="Category already exists or has already been proposed")
        db.add(
            CategoryProposal(
                name=name,
                description=f"Derived from unmatched customer request #{request.request_id}: {item.input_text[:200]}",
                proposed_by=admin.user_id,
            )
        )
        item.status = "closed"
        request.status = RequestStatus.CANCELLED
        notification_title = "New service category proposed"
        notification_message = f'"{name}" is not currently supported, so an administrator logged it as a proposed future category.'
    else:
        request.status = RequestStatus.CANCELLED
        item.status = "closed"
        notification_title = "Service request closed"
        notification_message = (
            payload.reason.strip()
            if payload.reason and payload.reason.strip()
            else "We could not match this request to a supported service, so it was closed. You can create a new request if you selected the wrong option."
        )

    item.reviewed_by = admin.user_id
    item.reviewed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.add(
        Notification(
            user_id=request.customer_id,
            related_request_id=request.request_id,
            event_type=f"unmatched_request_{payload.decision}",
            title=notification_title,
            message=notification_message,
        )
    )
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type=f"unmatched_request_{payload.decision}",
            target_type="unmatched_request",
            target_id=item.unmatched_id,
            reason=(payload.reason or payload.proposalName or (category.category_name if category else None)),
        )
    )
    db.commit()
    return {
        "id": item.unmatched_id,
        "requestId": request.request_id,
        "status": item.status,
        "categoryId": category.category_id if category else None,
    }


@router.get("/approved-export")
def approved_export(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    import csv
    import io
    from fastapi.responses import Response

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=["text", "category", "status"])
    writer.writeheader()
    grouped = {}
    for item in db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.APPROVED).all():
        text = scrub_pii(item.input_text)
        key = " ".join(text.casefold().split())
        category = canonical(item.suggested_category)
        category = "ac_refrigeration" if category == "hvac" else category
        if key in grouped and grouped[key]["category"] != category:
            raise HTTPException(409, "Approved dataset contains conflicting labels; resolve them before export")
        # Prevent spreadsheet formula execution when reviewing exported CSVs.
        safe_text = "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text
        grouped[key] = {"text": safe_text, "category": category, "status": "approved"}
    writer.writerows(grouped.values())
    return Response(
        output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=approved_labels.csv"},
    )


@router.post("/review-queue/{item_id}/resolve-conflict")
def resolve_approved_conflict(
    item_id: int,
    payload: ReviewDecision,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    """Allow an administrator to reject or re-assign an already-approved label to resolve export conflicts."""
    item = db.query(LabeledRequest).filter(LabeledRequest.labeled_id == item_id).with_for_update().first()
    if not item:
        raise HTTPException(status_code=404, detail="Labeled record not found")
    if payload.category == "reject":
        item.status = ReviewQueueStatus.REJECTED
    elif payload.category:
        cat_name = payload.category.strip()
        if cat_name != "other":
            matched = (
                db.query(ServiceCategory)
                .filter(
                    func.lower(ServiceCategory.category_name) == cat_name.lower(),
                    ServiceCategory.is_active.is_(True),
                    ServiceCategory.parent_category_id.is_(None),
                )
                .first()
            )
            if not matched:
                raise HTTPException(status_code=422, detail="Choose an active main category, 'other', or 'reject'")
            cat_name = matched.category_name
        item.suggested_category = cat_name
        item.status = ReviewQueueStatus.APPROVED
    else:
        raise HTTPException(status_code=422, detail="Provide a category or 'reject'")
    item.reviewed_by = admin.user_id
    details = dict(item.feedback_details or {})
    details["reviewHistory"] = details.get("reviewHistory", []) + [
        {
            "reviewer": admin.user_id,
            "decision": "resolve_conflict",
            "category": payload.category,
            "at": datetime.now(timezone.utc).isoformat(),
        }
    ]
    item.feedback_details = details
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type="ai_review_resolve_conflict",
            target_type="llm_labeled_request",
            target_id=item.labeled_id,
            reason=payload.reason or f"Resolved conflict -> {payload.category}",
        )
    )
    db.commit()
    return {"id": item.labeled_id, "status": item.status, "category": item.suggested_category}


@router.post("/review-queue/{item_id}/{decision}")
def decide_review(
    item_id: int,
    decision: str,
    payload: ReviewDecision | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    item = db.query(LabeledRequest).filter(LabeledRequest.labeled_id == item_id).with_for_update().first()
    if not item or decision not in {"approve", "reject"}:
        raise HTTPException(status_code=404, detail="Review item or decision not found")
    if item.status != ReviewQueueStatus.PENDING:
        raise HTTPException(409, "This feedback has already been reviewed")

    category_name = (payload.category if payload and payload.category else item.suggested_category).strip()
    matched_category = None
    if decision == "approve" and category_name != "other":
        matched_category = (
            db.query(ServiceCategory)
            .filter(
                func.lower(ServiceCategory.category_name) == category_name.lower(),
                ServiceCategory.is_active.is_(True),
                ServiceCategory.parent_category_id.is_(None),
            )
            .first()
        )
        if not matched_category:
            raise HTTPException(status_code=422, detail="Choose an active main category or other")
        category_name = matched_category.category_name

    if decision == "approve":
        key = _normalized_key(item.input_text)
        peers = db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.APPROVED).all()
        if any(_normalized_key(peer.input_text) == key and canonical(peer.suggested_category) != canonical(category_name) for peer in peers):
            raise HTTPException(409, "Conflicting approved label exists; resolve the conflict before approval")

    item.status = ReviewQueueStatus.APPROVED if decision == "approve" else ReviewQueueStatus.REJECTED
    old_category = item.suggested_category
    if category_name:
        item.suggested_category = category_name
    item.reviewed_by = admin.user_id
    reason = payload.reason if payload else None
    details = dict(item.feedback_details or {})
    child_id = payload.subcategoryId if payload and payload.subcategoryId else details.get("subcategoryId")
    if child_id and decision == "approve":
        child = db.get(ServiceCategory, child_id)
        parent = db.get(ServiceCategory, child.parent_category_id) if child and child.parent_category_id else None
        if not child or not child.is_active or not parent or parent.category_name != category_name:
            raise HTTPException(422, "Reviewed subcategory must belong to the selected category")
        details.update(subcategoryId=child.category_id, subcategory=child.category_name)
    details["reviewHistory"] = details.get("reviewHistory", []) + [
        {
            "reviewer": admin.user_id,
            "decision": decision,
            "category": category_name,
            "at": datetime.now(timezone.utc).isoformat(),
        }
    ]
    item.feedback_details = details
    if category_name != old_category:
        reason = f"category correction: {old_category} -> {category_name}; {reason or ''}".strip()
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type=f"ai_review_{decision}",
            target_type="llm_labeled_request",
            target_id=item.labeled_id,
            reason=reason,
        )
    )
    db.commit()
    return {"id": item.labeled_id, "status": item.status}


@router.get("/category-proposals")
def category_proposals(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    return [
        {"id": p.proposal_id, "name": p.name, "description": p.description, "status": p.status}
        for p in db.query(CategoryProposal).order_by(CategoryProposal.created_at.desc()).all()
    ]


@router.post("/category-proposals")
def create_category_proposal(
    payload: ProposalCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin", "provider")),
):
    name = payload.name.strip()
    if len(name) < 2:
        raise HTTPException(status_code=422, detail="Category name is too short")
    if (
        db.query(CategoryProposal).filter(func.lower(CategoryProposal.name) == name.lower()).first()
        or db.query(ServiceCategory).filter(func.lower(ServiceCategory.category_name) == name.lower()).first()
    ):
        raise HTTPException(status_code=409, detail="Category already exists or has already been proposed")
    if (
        db.query(CategoryProposal)
        .filter(
            CategoryProposal.proposed_by == admin.user_id,
            CategoryProposal.created_at >= datetime.utcnow() - timedelta(days=7),
        )
        .count()
        >= 20
    ):
        raise HTTPException(status_code=429, detail="Weekly category proposal limit reached")
    proposal = CategoryProposal(name=name, description=payload.description, proposed_by=admin.user_id)
    db.add(proposal)
    db.commit()
    db.refresh(proposal)
    return {"id": proposal.proposal_id, "name": proposal.name, "description": proposal.description, "status": proposal.status}


@router.post("/category-proposals/{proposal_id}/{decision}")
def decide_category(
    proposal_id: int,
    decision: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    proposal = (
        db.query(CategoryProposal)
        .filter(CategoryProposal.proposal_id == proposal_id)
        .with_for_update()
        .first()
    )
    if not proposal or decision not in {"approve", "reject"}:
        raise HTTPException(status_code=404, detail="Proposal or decision not found")
    if proposal.status != ReviewQueueStatus.PENDING:
        raise HTTPException(status_code=409, detail="Proposal has already been reviewed")
    proposal.status = ReviewQueueStatus.APPROVED if decision == "approve" else ReviewQueueStatus.REJECTED
    if decision == "approve" and not db.query(ServiceCategory).filter(func.lower(ServiceCategory.category_name) == proposal.name.lower()).first():
        db.add(ServiceCategory(category_name=proposal.name, description=proposal.description, is_active=True))
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type=f"category_proposal_{decision}",
            target_type="category_proposal",
            target_id=proposal.proposal_id,
            reason=proposal.name,
        )
    )
    db.commit()
    if decision == "approve":
        invalidate_retrieval_cache()
        ClassificationService._cache.clear()
    return {"id": proposal.proposal_id, "status": proposal.status}
