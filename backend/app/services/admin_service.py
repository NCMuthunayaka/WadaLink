import csv
import io
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException
from sqlalchemy import case, or_
from sqlalchemy.orm import Session

from app.models.admin_log import AdminLog
from app.models.classification_log import ClassificationLog
from app.models.customer import Customer
from app.models.equipment import Equipment, EquipmentStatus
from app.models.equipment_reservation import EquipmentReservation, ReservationStatus
from app.models.message import Message
from app.models.notification import DeliveryStatus, Notification, NotificationChannel
from app.models.provider import ApprovalStatus, Provider
from app.models.review import Review
from app.models.service_category import ServiceCategory
from app.models.service_request import RequestStatus, ServiceRequest
from app.core.security import hash_password
from app.models.user import AccountStatus, User, UserRole


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _initials(name: str) -> str:
    parts = [p for p in (name or "").strip().split() if p]
    if not parts:
        return "WL"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def _log_admin_action(
    db: Session,
    *,
    admin: User,
    action_type: str,
    category: str,
    action_label: str,
    target_type: str,
    target_id: int,
    target_title: str,
    target_sub: str = "",
    target_user_id: Optional[int] = None,
    reason: Optional[str] = None,
    status: str = "completed",
) -> AdminLog:
    log = AdminLog(
        admin_id=admin.user_id,
        target_user_id=target_user_id,
        action_type=action_type,
        target_type=target_type,
        target_id=target_id,
        reason=reason,
        category=category,
        action_label=action_label,
        target_title=target_title,
        target_sub=target_sub,
        status=status,
    )
    db.add(log)
    return log


def get_dashboard_summary(db: Session) -> dict:
    active_jobs = (
        db.query(ServiceRequest)
        .filter(ServiceRequest.status.in_([RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS]))
        .count()
    )
    pending_approvals = (
        db.query(Provider)
        .filter(Provider.approval_status == ApprovalStatus.PENDING)
        .count()
    )
    open_requests = (
        db.query(ServiceRequest)
        .filter(ServiceRequest.status == RequestStatus.OPEN)
        .count()
    )
    equipment_listings = db.query(Equipment).count()
    active_equipment = (
        db.query(Equipment)
        .filter(Equipment.status.in_([EquipmentStatus.IN_RENT, EquipmentStatus.RESERVED]))
        .count()
    )
    flagged_reviews = db.query(Review).filter(Review.is_flagged.is_(True)).count()
    flagged_equipment = db.query(Equipment).filter(Equipment.is_flagged.is_(True)).count()
    pending_equipment = db.query(Equipment).filter(Equipment.approval_status == ApprovalStatus.PENDING).count()

    provinces = {"Western": 0, "Central": 0, "North Western": 0}
    for (prov,) in db.query(Provider.province).filter(Provider.province.isnot(None)).all():
        p_lower = prov.lower()
        if "western" in p_lower and "north" not in p_lower:
            provinces["Western"] += 1
        elif "central" in p_lower:
            provinces["Central"] += 1
        elif "north western" in p_lower:
            provinces["North Western"] += 1

    return {
        "activeJobs": active_jobs,
        "pendingApprovals": pending_approvals,
        "pendingEquipmentApprovals": pending_equipment,
        "openRequests": open_requests,
        "equipmentListings": equipment_listings,
        "activeEquipment": active_equipment,
        "flaggedReviews": flagged_reviews,
        "pendingListings": open_requests + flagged_equipment + pending_equipment,
        "provinces": provinces,
    }


def list_providers(
    db: Session,
    *,
    status: Optional[str] = None,
    trade: Optional[str] = None,
    city: Optional[str] = None,
    search: Optional[str] = None,
) -> list[dict]:
    query = db.query(Provider, User).join(User, User.user_id == Provider.provider_id)

    if status:
        s_lower = status.strip().lower()
        if s_lower == "suspended":
            query = query.filter(User.account_status == AccountStatus.SUSPENDED)
        elif s_lower in {"pending", "approved", "rejected"}:
            query = query.filter(Provider.approval_status == ApprovalStatus(s_lower))
            if s_lower != "rejected":
                query = query.filter(User.account_status != AccountStatus.SUSPENDED)

    if trade and trade.strip().lower() != "all":
        t_term = f"%{trade.strip()}%"
        query = query.filter(or_(Provider.trade.ilike(t_term), Provider.business_name.ilike(t_term)))

    if city and city.strip().lower() != "all":
        c_term = f"%{city.strip()}%"
        query = query.filter(or_(Provider.city.ilike(c_term), Provider.location.ilike(c_term)))

    if search and search.strip():
        q_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.full_name.ilike(q_term),
                User.email.ilike(q_term),
                Provider.business_name.ilike(q_term),
                Provider.trade.ilike(q_term),
                Provider.nic.ilike(q_term),
                Provider.city.ilike(q_term),
            )
        )

    rows = query.order_by(Provider.created_at.desc()).all()
    results = []
    for p, u in rows:
        effective_status = (
            "suspended" if u.account_status == AccountStatus.SUSPENDED else p.approval_status.value
        )
        results.append(
            {
                "providerId": p.provider_id,
                "initials": _initials(u.full_name),
                "name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "businessName": p.business_name,
                "trade": p.trade or p.business_name or "General",
                "specialization": p.bio,
                "nic": p.nic,
                "nicVerified": p.nic_verified,
                "nicStatus": p.nic_status or ("Verified" if p.nic_verified else "Pending Check"),
                "policeClearance": p.police_clearance or "Pending",
                "location": p.location,
                "city": p.city,
                "province": p.province,
                "experienceYears": p.experience_years,
                "hourlyRate": float(p.hourly_rate) if p.hourly_rate is not None else None,
                "approvalStatus": p.approval_status.value,
                "accountStatus": u.account_status.value,
                "status": effective_status,
                "createdAt": p.created_at.isoformat() if p.created_at else None,
            }
        )
    return results


def decide_provider(
    db: Session,
    *,
    provider_id: int,
    decision: str,
    admin: User,
    reason: Optional[str] = None,
) -> dict:
    provider = db.get(Provider, provider_id)
    user = db.get(User, provider_id) if provider else None
    if not provider or not user or decision not in {"approve", "reject"}:
        raise HTTPException(status_code=404, detail="Provider or decision not found")

    if decision == "approve":
        provider.approval_status = ApprovalStatus.APPROVED
        provider.approved_by = admin.user_id
        provider.approved_at = _utcnow()
        user.account_status = AccountStatus.ACTIVE
        action_label = "Approved Provider"
        status_label = "approved"
        notif_title = "Provider account approved"
        notif_message = "Your WadaLink provider application was approved. You can now quote on jobs and list equipment for customers."
    else:
        provider.approval_status = ApprovalStatus.REJECTED
        provider.approved_by = None
        action_label = "Rejected Provider"
        status_label = "rejected"
        notif_title = "Provider application rejected"
        notif_message = (
            f"Your provider application was rejected. Reason: {reason}"
            if reason
            else "Your provider application was rejected by an administrator. Review your profile details or contact support."
        )

    db.add(
        Notification(
            user_id=provider_id,
            event_type=f"provider_{decision}",
            title=notif_title,
            message=notif_message,
            channel=NotificationChannel.IN_APP,
            delivery_status=DeliveryStatus.PENDING,
        )
    )
    _log_admin_action(
        db,
        admin=admin,
        action_type=f"provider_{decision}",
        category="approvals",
        action_label=action_label,
        target_type="provider",
        target_id=provider_id,
        target_title=user.full_name,
        target_sub=f"{provider.trade or provider.business_name or 'Provider'} · {provider.city or 'Sri Lanka'}",
        target_user_id=provider_id,
        reason=reason,
        status=status_label,
    )
    db.commit()
    return {
        "providerId": provider_id,
        "approvalStatus": provider.approval_status.value,
        "accountStatus": user.account_status.value,
    }


def suspend_provider(
    db: Session,
    *,
    provider_id: int,
    admin: User,
    reason: Optional[str] = None,
) -> dict:
    provider = db.get(Provider, provider_id)
    user = db.get(User, provider_id) if provider else None
    if not provider or not user:
        raise HTTPException(status_code=404, detail="Provider not found")

    user.account_status = AccountStatus.SUSPENDED
    db.add(
        Notification(
            user_id=provider_id,
            event_type="provider_suspended",
            title="Provider account suspended",
            message=(
                f"Your provider account was suspended. Reason: {reason}"
                if reason
                else "Your provider account was suspended by an administrator."
            ),
            channel=NotificationChannel.IN_APP,
            delivery_status=DeliveryStatus.PENDING,
        )
    )
    _log_admin_action(
        db,
        admin=admin,
        action_type="provider_suspend",
        category="suspensions",
        action_label="Suspended Provider",
        target_type="provider",
        target_id=provider_id,
        target_title=user.full_name,
        target_sub=f"{provider.trade or provider.business_name or 'Provider'} · {provider.city or 'Sri Lanka'}",
        target_user_id=provider_id,
        reason=reason or "Compliance audit suspension",
        status="suspended",
    )
    db.commit()
    return {"providerId": provider_id, "accountStatus": user.account_status.value}


def export_providers_csv(db: Session) -> str:
    rows = list_providers(db)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "ID",
            "Full Name",
            "Email",
            "NIC",
            "Trade",
            "Specialization",
            "Phone",
            "City",
            "Province",
            "Experience Years",
            "Status",
            "Created At",
        ]
    )
    for r in rows:
        writer.writerow(
            [
                r["providerId"],
                r["name"],
                r["email"],
                r["nic"] or "",
                r["trade"],
                r["specialization"] or "",
                r["phone"] or "",
                r["city"] or "",
                r["province"] or "",
                r["experienceYears"],
                r["status"],
                r["createdAt"] or "",
            ]
        )
    return buf.getvalue()


def list_service_requests(
    db: Session,
    *,
    tab: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
) -> list[dict]:
    query = (
        db.query(ServiceRequest, Customer, User, ServiceCategory)
        .join(Customer, Customer.customer_id == ServiceRequest.customer_id)
        .join(User, User.user_id == Customer.customer_id)
        .outerjoin(ServiceCategory, ServiceCategory.category_id == ServiceRequest.category_id)
    )

    if tab == "flagged":
        query = query.filter(ServiceRequest.is_flagged.is_(True))
    elif tab == "review":
        query = query.filter(ServiceRequest.status == RequestStatus.OPEN)

    if category and category.strip().lower() != "all":
        query = query.filter(ServiceCategory.category_name.ilike(f"%{category.strip()}%"))

    if status and status.strip().lower() != "all":
        s_norm = status.strip().lower().replace(" ", "_")
        if s_norm == "flagged":
            query = query.filter(ServiceRequest.is_flagged.is_(True))
        elif s_norm in {e.value for e in RequestStatus}:
            query = query.filter(ServiceRequest.status == RequestStatus(s_norm))

    if search and search.strip():
        q_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ServiceRequest.title.ilike(q_term),
                ServiceRequest.description.ilike(q_term),
                User.full_name.ilike(q_term),
                ServiceRequest.city.ilike(q_term),
                ServiceRequest.address.ilike(q_term),
            )
        )

    rows = query.order_by(ServiceRequest.created_at.desc()).limit(200).all()

    request_ids = [sr.request_id for sr, _, _, _ in rows]
    latest_cls: dict[int, ClassificationLog] = {}
    if request_ids:
        cls_rows = (
            db.query(ClassificationLog)
            .filter(ClassificationLog.request_id.in_(request_ids))
            .order_by(ClassificationLog.created_at.desc())
            .all()
        )
        for cl in cls_rows:
            if cl.request_id not in latest_cls:
                latest_cls[cl.request_id] = cl

    results = []
    for sr, _cust, u, cat in rows:
        cl = latest_cls.get(sr.request_id)
        if tab == "ai" and cl is None:
            continue
        results.append(
            {
                "requestId": sr.request_id,
                "code": f"SR-{sr.request_id}",
                "title": sr.title,
                "description": sr.description,
                "customerName": u.full_name,
                "customerInitials": _initials(u.full_name),
                "categoryId": sr.category_id,
                "category": cat.category_name if cat else "Uncategorized",
                "urgency": sr.urgency.value,
                "status": sr.status.value,
                "city": sr.city or "",
                "district": sr.district or "",
                "address": sr.address,
                "isFlagged": sr.is_flagged,
                "flagReason": sr.flag_reason,
                "confidence": float(cl.confidence_score) if cl and cl.confidence_score is not None else None,
                "confidenceStatus": cl.status.value if cl else None,
                "createdAt": sr.created_at.isoformat() if sr.created_at else None,
            }
        )
    return results


def reassign_service_request_category(
    db: Session,
    *,
    request_id: int,
    category_id: int,
    admin: User,
) -> dict:
    sr = db.get(ServiceRequest, request_id)
    if not sr:
        raise HTTPException(status_code=404, detail="Service request not found")
    cat = db.get(ServiceCategory, category_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Service category not found")

    sr.category_id = category_id
    from app.ai.context import normalize, urgency_assessment
    from app.ai.groq_classifier import scrub_pii
    from app.ai.pipeline import category_guidance
    from app.models.classification_log import ClassificationLog, ClassificationStatus
    from app.services.classification_service import ClassificationService
    from app.services.estimate_service import historical_estimate

    combined = normalize(f"{sr.title or ''} {sr.description or ''}")
    hazard = urgency_assessment(combined)
    db.add(
        ClassificationLog(
            request_id=request_id,
            category_id=cat.category_id,
            predicted_urgency=sr.urgency,
            model_name="admin-reassignment",
            model_version=ClassificationService.pipeline.taxonomy_version,
            layer="admin",
            decision_state="manual_selection",
            mechanism="admin_reassignment",
            layers_attempted=[{"layer": "admin", "outcome": "reassigned"}],
            taxonomy_version=ClassificationService.pipeline.taxonomy_version,
            policy_version=ClassificationService.pipeline.policy_version,
            confidence_score=0.0,
            input_text=scrub_pii(combined),
            output_json={
                **hazard,
                **category_guidance(cat.category_name),
                **historical_estimate(db, cat.category_id),
                "subcategory": None,
                "reason": f"Category reassigned to {cat.category_name} by admin.",
            },
            status=ClassificationStatus.SUCCESS,
        )
    )
    _log_admin_action(
        db,
        admin=admin,
        action_type="request_reassign_category",
        category="moderation",
        action_label="Reassigned Category",
        target_type="service_request",
        target_id=request_id,
        target_title=sr.title,
        target_sub=f"Category -> {cat.category_name}",
        status="completed",
    )
    db.commit()
    return {"requestId": request_id, "categoryId": category_id, "category": cat.category_name}


def decide_service_request(
    db: Session,
    *,
    request_id: int,
    decision: str,
    admin: User,
    reason: Optional[str] = None,
) -> dict:
    sr = db.get(ServiceRequest, request_id)
    if not sr or decision not in {"approve", "flag", "remove"}:
        raise HTTPException(status_code=404, detail="Service request or decision not found")

    if decision == "approve":
        sr.is_flagged = False
        sr.flag_reason = None
        action_label = "Approved Listing"
        status_label = "approved"
    elif decision == "flag":
        sr.is_flagged = True
        sr.flag_reason = reason or "Flagged by admin for review"
        action_label = "Flagged Listing"
        status_label = "flagged"
    else:
        sr.status = RequestStatus.CANCELLED
        action_label = "Removed Listing"
        status_label = "removed"

    _log_admin_action(
        db,
        admin=admin,
        action_type=f"request_{decision}",
        category="moderation",
        action_label=action_label,
        target_type="service_request",
        target_id=request_id,
        target_title=sr.title,
        target_sub=sr.city or sr.address,
        reason=reason,
        status=status_label,
    )
    db.commit()
    return {
        "requestId": request_id,
        "status": sr.status.value,
        "isFlagged": sr.is_flagged,
        "flagReason": sr.flag_reason,
    }


def list_admin_equipment(
    db: Session,
    *,
    category: Optional[str] = None,
    district: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
) -> list[dict]:
    query = (
        db.query(Equipment, Provider, User)
        .join(Provider, Provider.provider_id == Equipment.owner_provider_id)
        .join(User, User.user_id == Provider.provider_id)
    )

    if category and category.strip().lower() != "all":
        query = query.filter(Equipment.category.ilike(f"%{category.strip()}%"))

    if district and district.strip().lower() != "all":
        d_term = f"%{district.strip()}%"
        query = query.filter(or_(Equipment.district.ilike(d_term), Equipment.location.ilike(d_term)))

    if status and status.strip().lower() != "all":
        s_norm = status.strip().lower()
        if s_norm == "flagged":
            query = query.filter(Equipment.is_flagged.is_(True))
        elif s_norm in {"pending", "pending_approval"}:
            query = query.filter(Equipment.approval_status == ApprovalStatus.PENDING)
        elif s_norm == "approved":
            query = query.filter(Equipment.approval_status == ApprovalStatus.APPROVED)
        elif s_norm == "rejected":
            query = query.filter(Equipment.approval_status == ApprovalStatus.REJECTED)
        elif s_norm in {e.value for e in EquipmentStatus}:
            query = query.filter(Equipment.status == EquipmentStatus(s_norm))

    if search and search.strip():
        q_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Equipment.equipment_name.ilike(q_term),
                Equipment.model.ilike(q_term),
                Equipment.category.ilike(q_term),
                User.full_name.ilike(q_term),
                Equipment.location.ilike(q_term),
            )
        )

    rows = (
        query.order_by(
            case((Equipment.approval_status == ApprovalStatus.PENDING, 0), else_=1),
            Equipment.created_at.desc(),
        )
        .limit(200)
        .all()
    )
    results = []
    for eq, _prov, u in rows:
        results.append(
            {
                "equipmentId": eq.equipment_id,
                "code": f"EQ-{eq.equipment_id}",
                "title": eq.equipment_name,
                "model": eq.model or "",
                "brand": eq.brand or "",
                "category": eq.category or "General",
                "dailyRate": float(eq.daily_rate),
                "depositAmount": float(eq.deposit_amount),
                "imageUrl": eq.image_url,
                "ownerName": u.full_name,
                "ownerProviderId": eq.owner_provider_id,
                "location": eq.location or eq.pickup_location or "",
                "district": eq.district or "",
                "status": eq.status.value,
                "approvalStatus": eq.approval_status.value,
                "rejectionReason": eq.rejection_reason,
                "isFlagged": eq.is_flagged,
                "flagReason": eq.flag_reason,
                "lockboxPin": eq.lockbox_pin,
                "createdAt": eq.created_at.isoformat() if eq.created_at else None,
            }
        )
    return results


def decide_equipment(
    db: Session,
    *,
    equipment_id: int,
    action: str,
    admin: User,
    reason: Optional[str] = None,
) -> dict:
    eq = db.query(Equipment).filter(Equipment.equipment_id == equipment_id).with_for_update().populate_existing().first()
    valid_actions = {"approve", "reject", "dismiss_flag", "remove", "inspect_return"}
    if not eq or action not in valid_actions:
        raise HTTPException(status_code=404, detail="Equipment or action not found")

    if action == "approve":
        if eq.status in {EquipmentStatus.SUSPENDED, EquipmentStatus.UNAVAILABLE}:
            eq.status = EquipmentStatus.AVAILABLE
        eq.approval_status = ApprovalStatus.APPROVED
        eq.approved_by = admin.user_id
        eq.approved_at = _utcnow()
        eq.rejection_reason = None
        eq.is_flagged = False
        eq.flag_reason = None
        action_label = "Approved Equipment"
        status_label = "approved"
        db.add(
            Notification(
                user_id=eq.owner_provider_id,
                event_type="equipment_approved",
                title="Equipment listing approved",
                message=f'Your equipment "{eq.equipment_name}" was approved and is now visible to customers.',
                channel=NotificationChannel.IN_APP,
                delivery_status=DeliveryStatus.PENDING,
            )
        )
    elif action == "reject":
        eq.approval_status = ApprovalStatus.REJECTED
        eq.approved_by = None
        eq.approved_at = None
        eq.rejection_reason = (reason or "").strip() or "Listing did not meet marketplace verification requirements"
        action_label = "Rejected Equipment"
        status_label = "rejected"
        db.add(
            Notification(
                user_id=eq.owner_provider_id,
                event_type="equipment_rejected",
                title="Equipment listing rejected",
                message=f'Your equipment "{eq.equipment_name}" was rejected. Reason: {eq.rejection_reason}',
                channel=NotificationChannel.IN_APP,
                delivery_status=DeliveryStatus.PENDING,
            )
        )
    elif action == "dismiss_flag":
        eq.is_flagged = False
        eq.flag_reason = None
        action_label = "Dismissed Equipment Flag"
        status_label = eq.status.value
    elif action == "remove":
        eq.status = EquipmentStatus.SUSPENDED
        eq.approval_status = ApprovalStatus.REJECTED
        if reason:
            eq.rejection_reason = reason
        action_label = "Removed Equipment Listing"
        status_label = "suspended"
        db.add(
            Notification(
                user_id=eq.owner_provider_id,
                event_type="equipment_removed",
                title="Equipment listing removed",
                message=(
                    f'Your equipment "{eq.equipment_name}" was removed. Reason: {reason}'
                    if reason
                    else f'Your equipment "{eq.equipment_name}" was removed by an administrator.'
                ),
                channel=NotificationChannel.IN_APP,
                delivery_status=DeliveryStatus.PENDING,
            )
        )
    else:  # inspect_return
        pending_res = (
            db.query(EquipmentReservation)
            .filter(
                EquipmentReservation.equipment_id == equipment_id,
                EquipmentReservation.status == ReservationStatus.RETURN_PENDING,
            )
            .order_by(EquipmentReservation.created_at.desc())
            .first()
        )
        if pending_res:
            pending_res.status = ReservationStatus.RETURNED
            pending_res.returned_at = _utcnow()
        elif eq.status != EquipmentStatus.RETURN_PENDING:
            raise HTTPException(status_code=409, detail="No return is awaiting inspection")
        eq.status = EquipmentStatus.AVAILABLE
        action_label = "Completed Return Inspection"
        status_label = "available"

    from app.services.reservation_service import ReservationService
    ReservationService._sync_equipment_status(db, eq)
    status_label = eq.status.value

    _log_admin_action(
        db,
        admin=admin,
        action_type=f"equipment_{action}",
        category="moderation",
        action_label=action_label,
        target_type="equipment",
        target_id=equipment_id,
        target_title=eq.equipment_name,
        target_sub=eq.location or eq.district or eq.category or "",
        target_user_id=eq.owner_provider_id,
        reason=reason,
        status=status_label,
    )
    db.commit()
    return {
        "equipmentId": equipment_id,
        "status": eq.status.value,
        "approvalStatus": eq.approval_status.value,
        "rejectionReason": eq.rejection_reason,
        "isFlagged": eq.is_flagged,
    }


def list_admin_reviews(
    db: Session,
    *,
    filter_type: Optional[str] = None,
    search: Optional[str] = None,
) -> list[dict]:
    query = db.query(Review)
    if filter_type == "flagged":
        query = query.filter(Review.is_flagged.is_(True))
    elif filter_type == "5stars":
        query = query.filter(Review.rating == 5)
    elif filter_type == "low":
        query = query.filter(Review.rating <= 2)

    reviews = query.order_by(Review.created_at.desc()).limit(200).all()
    user_ids = {r.reviewer_id for r in reviews} | {r.reviewee_id for r in reviews}
    users_map = (
        {u.user_id: u for u in db.query(User).filter(User.user_id.in_(user_ids)).all()}
        if user_ids
        else {}
    )

    results = []
    q_lower = search.strip().lower() if search and search.strip() else None
    for rev in reviews:
        reviewer = users_map.get(rev.reviewer_id)
        reviewee = users_map.get(rev.reviewee_id)
        reviewer_name = reviewer.full_name if reviewer else f"User #{rev.reviewer_id}"
        reviewee_name = reviewee.full_name if reviewee else f"User #{rev.reviewee_id}"

        if q_lower and (
            q_lower not in (rev.comment or "").lower()
            and q_lower not in reviewer_name.lower()
            and q_lower not in reviewee_name.lower()
        ):
            continue

        results.append(
            {
                "reviewId": rev.review_id,
                "code": f"REV-{rev.review_id}",
                "requestId": rev.request_id,
                "reservationId": rev.reservation_id,
                "rating": rev.rating,
                "comment": rev.comment,
                "isFlagged": rev.is_flagged,
                "flagTitle": rev.flag_title,
                "flagReason": rev.flag_reason,
                "moderationStatus": rev.moderation_status,
                "alertInfo": rev.alert_info,
                "authorName": reviewer_name,
                "authorRole": reviewer.role.value if reviewer else "customer",
                "targetName": reviewee_name,
                "targetRole": reviewee.role.value if reviewee else "provider",
                "createdAt": rev.created_at.isoformat() if rev.created_at else None,
            }
        )
    return results


def get_review_chat_investigation(db: Session, *, review_id: int) -> dict:
    rev = db.get(Review, review_id)
    if not rev:
        raise HTTPException(status_code=404, detail="Review not found")

    messages_data = []
    if rev.request_id is not None:
        rows = (
            db.query(Message, User)
            .join(User, User.user_id == Message.sender_id)
            .filter(Message.request_id == rev.request_id)
            .order_by(Message.sent_at.asc())
            .all()
        )
        for msg, sender in rows:
            messages_data.append(
                {
                    "messageId": msg.message_id,
                    "senderId": msg.sender_id,
                    "senderName": sender.full_name,
                    "senderRole": sender.role.value,
                    "text": msg.message_text,
                    "sentAt": msg.sent_at.isoformat() if msg.sent_at else None,
                }
            )

    return {
        "reviewId": rev.review_id,
        "requestId": rev.request_id,
        "reservationId": rev.reservation_id,
        "messages": messages_data,
    }


def decide_review(
    db: Session,
    *,
    review_id: int,
    action: str,
    admin: User,
    reason: Optional[str] = None,
) -> dict:
    rev = db.get(Review, review_id)
    valid_actions = {"keep", "hide", "penalize_provider"}
    if not rev or action not in valid_actions:
        raise HTTPException(status_code=404, detail="Review or action not found")

    reviewee = db.get(User, rev.reviewee_id)
    if action == "keep":
        rev.moderation_status = "approved"
        rev.is_flagged = False
        action_label = "Approved Review"
        cat = "reviews"
    elif action == "hide":
        rev.moderation_status = "hidden"
        rev.is_flagged = False
        action_label = "Hidden Abusive Review"
        cat = "reviews"
    else:  # penalize_provider
        rev.moderation_status = "hidden"
        rev.is_flagged = False
        if reviewee:
            reviewee.account_status = AccountStatus.SUSPENDED
        action_label = "Penalized Provider & Froze Payout"
        cat = "suspensions"

    _log_admin_action(
        db,
        admin=admin,
        action_type=f"review_{action}",
        category=cat,
        action_label=action_label,
        target_type="review",
        target_id=review_id,
        target_title=f"Review #{review_id}",
        target_sub=reviewee.full_name if reviewee else f"User #{rev.reviewee_id}",
        target_user_id=rev.reviewee_id,
        reason=reason,
        status=rev.moderation_status,
    )
    db.commit()
    return {
        "reviewId": review_id,
        "moderationStatus": rev.moderation_status,
        "isFlagged": rev.is_flagged,
    }


def list_admin_logs(
    db: Session,
    *,
    category: Optional[str] = None,
    admin_id: Optional[int] = None,
    date_range: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 200,
) -> list[dict]:
    query = db.query(AdminLog, User).join(User, User.user_id == AdminLog.admin_id)

    if category and category.strip().lower() != "all":
        query = query.filter(AdminLog.category == category.strip().lower())

    if admin_id is not None:
        query = query.filter(AdminLog.admin_id == admin_id)

    if date_range and date_range.strip().lower() != "all":
        now = _utcnow()
        dr = date_range.strip().lower()
        if dr == "today":
            cutoff = now.replace(hour=0, minute=0, second=0, microsecond=0)
            query = query.filter(AdminLog.created_at >= cutoff)
        elif dr == "7d":
            query = query.filter(AdminLog.created_at >= now - timedelta(days=7))
        elif dr == "30d":
            query = query.filter(AdminLog.created_at >= now - timedelta(days=30))

    if search and search.strip():
        q_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                AdminLog.action_type.ilike(q_term),
                AdminLog.action_label.ilike(q_term),
                AdminLog.target_title.ilike(q_term),
                AdminLog.reason.ilike(q_term),
                User.full_name.ilike(q_term),
            )
        )

    rows = query.order_by(AdminLog.created_at.desc()).limit(limit).all()
    return [
        {
            "logId": log.log_id,
            "code": f"#LOG-{log.log_id}",
            "adminId": log.admin_id,
            "adminName": admin_user.full_name,
            "adminInitials": _initials(admin_user.full_name),
            "actionType": log.action_type,
            "actionLabel": log.action_label or log.action_type,
            "category": log.category,
            "targetType": log.target_type,
            "targetId": log.target_id,
            "targetTitle": log.target_title or f"{log.target_type or 'item'} #{log.target_id or ''}",
            "targetSub": log.target_sub or "",
            "notes": log.reason or "",
            "status": log.status,
            "createdAt": log.created_at.isoformat() if log.created_at else None,
        }
        for log, admin_user in rows
    ]


def export_admin_logs_csv(
    db: Session,
    *,
    category: Optional[str] = None,
    date_range: Optional[str] = None,
) -> str:
    rows = list_admin_logs(db, category=category, date_range=date_range, limit=1000)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["Log ID", "Timestamp", "Admin", "Category", "Action", "Target", "Details", "Notes", "Status"]
    )
    for r in rows:
        writer.writerow(
            [
                r["code"],
                r["createdAt"] or "",
                r["adminName"],
                r["category"],
                r["actionLabel"],
                r["targetTitle"],
                r["targetSub"],
                r["notes"],
                r["status"],
            ]
        )
    return buf.getvalue()


def list_admins(db: Session) -> list[dict]:
    rows = (
        db.query(User)
        .filter(User.role == UserRole.ADMIN)
        .order_by(User.created_at.desc())
        .all()
    )
    return [
        {
            "userId": u.user_id,
            "initials": _initials(u.full_name),
            "fullName": u.full_name,
            "email": u.email,
            "phone": u.phone or "",
            "status": u.account_status.value,
            "createdAt": u.created_at.isoformat() if u.created_at else None,
        }
        for u in rows
    ]


def create_admin(
    db: Session,
    *,
    full_name: str,
    email: str,
    password: str,
    phone: Optional[str],
    created_by: User,
) -> dict:
    email_clean = email.strip().lower()
    existing = db.query(User).filter(User.email.ilike(email_clean)).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    new_admin = User(
        full_name=full_name.strip(),
        email=email_clean,
        password_hash=hash_password(password),
        phone=phone.strip() if phone else None,
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    db.add(new_admin)
    db.flush()

    _log_admin_action(
        db,
        admin=created_by,
        action_type="admin_create",
        category="system",
        action_label="Created Admin Account",
        target_type="user",
        target_id=new_admin.user_id,
        target_title=new_admin.full_name,
        target_sub=new_admin.email,
        target_user_id=new_admin.user_id,
        status="completed",
    )
    db.commit()
    db.refresh(new_admin)

    return {
        "userId": new_admin.user_id,
        "initials": _initials(new_admin.full_name),
        "fullName": new_admin.full_name,
        "email": new_admin.email,
        "phone": new_admin.phone or "",
        "status": new_admin.account_status.value,
        "createdAt": new_admin.created_at.isoformat() if new_admin.created_at else None,
    }
