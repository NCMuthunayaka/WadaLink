from typing import Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_role
from app.models.equipment import Equipment
from app.models.service_request import ServiceRequest
from app.models.user import User
from app.schemas.admin_schema import AdminDecisionRequest, ReassignCategoryRequest, AdminCreateRequest
from app.schemas.profile_schema import ProviderScopeReview
from app.services import admin_service, profile_service
from app.services import complaint_service

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/dashboard")
def dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.get_dashboard_summary(db)


@router.get("/providers")
def list_providers(
    status: Optional[str] = Query(default=None),
    trade: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.list_providers(db, status=status, trade=trade, city=city, search=search)


@router.get("/providers/pending")
def pending_providers(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.list_providers(db, status="pending")


@router.get("/providers/export")
def export_providers_csv(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    csv_content = admin_service.export_providers_csv(db)
    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=wedalink_provider_directory.csv"},
    )


@router.post("/providers/{provider_id}/suspend")
def suspend_provider(
    provider_id: int,
    payload: AdminDecisionRequest | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return admin_service.suspend_provider(
        db,
        provider_id=provider_id,
        admin=admin,
        reason=payload.reason if payload else None,
    )


@router.post("/providers/{provider_id}/{decision}")
def decide_provider(
    provider_id: int,
    decision: str,
    payload: AdminDecisionRequest | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return admin_service.decide_provider(
        db,
        provider_id=provider_id,
        decision=decision,
        admin=admin,
        reason=payload.reason if payload else None,
    )


@router.get("/provider-scope-changes")
def pending_provider_scope_changes(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return profile_service.get_pending_provider_scope_changes(db)


@router.post("/provider-scope-changes/{scope_change_id}/{decision}")
def decide_provider_scope_change(
    scope_change_id: int,
    decision: str,
    payload: ProviderScopeReview | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return profile_service.decide_provider_scope_change(
        db,
        scope_change_id,
        decision,
        admin,
        payload.note if payload else None,
    )


@router.get("/listings")
def listings(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return {
        "serviceRequests": [
            {"id": r.request_id, "title": r.title, "status": r.status.value}
            for r in db.query(ServiceRequest).order_by(ServiceRequest.created_at.desc()).limit(100)
        ],
        "equipment": [
            {"id": e.equipment_id, "name": e.equipment_name, "status": e.status.value}
            for e in db.query(Equipment).order_by(Equipment.created_at.desc()).limit(100)
        ],
    }


@router.get("/service-requests")
def list_service_requests(
    tab: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.list_service_requests(
        db, tab=tab, category=category, status=status, search=search
    )


@router.patch("/service-requests/{request_id}/category")
def reassign_service_request_category(
    request_id: int,
    payload: ReassignCategoryRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return admin_service.reassign_service_request_category(
        db, request_id=request_id, category_id=payload.category_id, admin=admin
    )


@router.post("/service-requests/{request_id}/{decision}")
def decide_service_request(
    request_id: int,
    decision: str,
    payload: AdminDecisionRequest | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return admin_service.decide_service_request(
        db,
        request_id=request_id,
        decision=decision,
        admin=admin,
        reason=payload.reason if payload else None,
    )


@router.get("/equipment")
def list_admin_equipment(
    category: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.list_admin_equipment(
        db, category=category, district=district, status=status, search=search
    )


@router.post("/equipment/{equipment_id}/{action}")
def decide_equipment(
    equipment_id: int,
    action: str,
    payload: AdminDecisionRequest | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return admin_service.decide_equipment(
        db,
        equipment_id=equipment_id,
        action=action,
        admin=admin,
        reason=payload.reason if payload else None,
    )


@router.get("/reviews")
def list_admin_reviews(
    filter: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.list_admin_reviews(db, filter_type=filter, search=search)


@router.get("/app-feedback")
def list_app_feedback(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return complaint_service.list_app_feedback(db)


@router.get("/reviews/{review_id}/chat")
def review_chat_investigation(
    review_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.get_review_chat_investigation(db, review_id=review_id)


@router.post("/reviews/{review_id}/{action}")
def decide_review(
    review_id: int,
    action: str,
    payload: AdminDecisionRequest | None = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return admin_service.decide_review(
        db,
        review_id=review_id,
        action=action,
        admin=admin,
        reason=payload.reason if payload else None,
    )


@router.get("/logs")
def list_admin_logs(
    category: Optional[str] = Query(default=None),
    admin_id: Optional[int] = Query(default=None),
    date_range: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.list_admin_logs(
        db, category=category, admin_id=admin_id, date_range=date_range, search=search, limit=limit
    )


@router.get("/logs/export")
def export_admin_logs(
    category: Optional[str] = Query(default=None),
    date_range: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    csv_content = admin_service.export_admin_logs_csv(db, category=category, date_range=date_range)
    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=wedalink_audit_logs.csv"},
    )

@router.get("/admins")
def list_admins(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return admin_service.list_admins(db)


@router.post("/admins", status_code=201)
def create_admin(
    payload: AdminCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return admin_service.create_admin(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
        phone=payload.phone,
        created_by=admin,
    )
