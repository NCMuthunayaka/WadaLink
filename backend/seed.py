"""
Idempotent database seed script for WedaLink (Neon PostgreSQL / local SQLite).
Populates initial admin account, categories, customers, providers, service requests,
equipment listings, reviews, and audit logs matching admin/includes/config.php.

Usage (from backend/ directory):
    python seed.py
"""
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.core.security import hash_password
from app.models.admin_log import AdminLog
from app.models.base import SessionLocal
from app.models.customer import Customer
from app.models.equipment import Equipment, EquipmentStatus
from app.models.provider import ApprovalStatus, Provider
from app.models.review import Review
from app.models.service_category import ServiceCategory
from app.models.service_request import RequestStatus, ServiceRequest, UrgencyLevel
from app.models.user import AccountStatus, User, UserRole


def _get_or_create_user(
    db: Session,
    *,
    email: str,
    full_name: str,
    password: str,
    phone: str,
    role: UserRole,
    account_status: AccountStatus = AccountStatus.ACTIVE,
) -> tuple[User, bool]:
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        return existing, False
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(password),
        phone=phone,
        role=role,
        account_status=account_status,
    )
    db.add(user)
    db.flush()
    return user, True


def seed() -> None:
    db = SessionLocal()
    try:
        # 1. Admin Account
        admin_user, _ = _get_or_create_user(
            db,
            email="admin@wedalink.lk",
            full_name="A.K.N.M. Alahakoon",
            password="AdminPassword123!",
            phone="+94 77 000 0001",
            role=UserRole.ADMIN,
        )

        # 2. Service Categories
        category_defs = [
            ("Electrician", "Electrical wiring, DB boards, surge protection & repairs"),
            ("Plumbing", "Pipe leaks, bathroom fittings, water pumps & drainage"),
            ("AC Repair", "Split & inverter AC servicing, gas refilling & installation"),
            ("Carpentry", "Custom woodwork, door locks, roof & furniture repairs"),
            ("Masonry", "Tiling, plastering, waterproofing & structural masonry"),
        ]
        categories: dict[str, ServiceCategory] = {}
        for name, desc in category_defs:
            cat = db.query(ServiceCategory).filter(ServiceCategory.category_name == name).first()
            if not cat:
                cat = ServiceCategory(category_name=name, description=desc, is_active=True)
                db.add(cat)
                db.flush()
            categories[name] = cat

        # 3. Customers
        cust_nimali, created = _get_or_create_user(
            db,
            email="nimali@wedalink.lk",
            full_name="Nimali Fernando",
            password="CustomerPassword123!",
            phone="+94 71 222 3344",
            role=UserRole.CUSTOMER,
        )
        if created:
            db.add(
                Customer(
                    customer_id=cust_nimali.user_id,
                    address="45 Galle Road, Colombo 03",
                    latitude=Decimal("6.9061000"),
                    longitude=Decimal("79.8522000"),
                )
            )

        cust_dilshan, created = _get_or_create_user(
            db,
            email="dilshan@wedalink.lk",
            full_name="Dilshan Jayawardena",
            password="CustomerPassword123!",
            phone="+94 77 333 4455",
            role=UserRole.CUSTOMER,
        )
        if created:
            db.add(
                Customer(
                    customer_id=cust_dilshan.user_id,
                    address="12 Peradeniya Road, Kandy",
                    latitude=Decimal("7.2845000"),
                    longitude=Decimal("80.6251000"),
                )
            )

        # 4. Providers (matching admin/includes/config.php demo providers)
        provider_specs = [
            {
                "email": "kasun.perera@wedalink.lk",
                "full_name": "Kasun Perera",
                "phone": "+94 77 123 4567",
                "business_name": "Perera Electricals",
                "trade": "Electrician",
                "bio": "Domestic wiring & 3-phase boards",
                "nic": "198923401928",
                "nic_verified": True,
                "nic_status": "Verified (NIC Uploaded)",
                "police_clearance": "Cleared (2026)",
                "location": "Colombo 07",
                "city": "Colombo",
                "province": "Western Province",
                "experience_years": 8,
                "hourly_rate": Decimal("1800.00"),
                "approval_status": ApprovalStatus.PENDING,
                "cat_key": "Electrician",
            },
            {
                "email": "ruwan.silva@wedalink.lk",
                "full_name": "Ruwan Silva",
                "phone": "+94 71 456 7890",
                "business_name": "Silva Plumbing Works",
                "trade": "Plumber",
                "bio": "Commercial pipefitting & pump installations",
                "nic": "199210402819",
                "nic_verified": True,
                "nic_status": "Verified (NIC Uploaded)",
                "police_clearance": "Pending Check",
                "location": "Kandy City",
                "city": "Kandy",
                "province": "Central Province",
                "experience_years": 5,
                "hourly_rate": Decimal("1500.00"),
                "approval_status": ApprovalStatus.PENDING,
                "cat_key": "Plumbing",
            },
            {
                "email": "mahesh.bandara@wedalink.lk",
                "full_name": "Mahesh Bandara",
                "phone": "+94 76 789 0123",
                "business_name": "CoolTech AC Solutions",
                "trade": "AC Tech",
                "bio": "Inverter AC diagnostics & refrigerant recharge",
                "nic": "198734109283",
                "nic_verified": True,
                "nic_status": "Verified (NIC Uploaded)",
                "police_clearance": "Cleared (2026)",
                "location": "Kurunegala",
                "city": "Kurunegala",
                "province": "North Western Province",
                "experience_years": 10,
                "hourly_rate": Decimal("2200.00"),
                "approval_status": ApprovalStatus.APPROVED,
                "cat_key": "AC Repair",
            },
        ]

        providers_map: dict[str, Provider] = {}
        for spec in provider_specs:
            p_user, p_created = _get_or_create_user(
                db,
                email=spec["email"],
                full_name=spec["full_name"],
                password="ProviderPassword123!",
                phone=spec["phone"],
                role=UserRole.PROVIDER,
            )
            prov = db.get(Provider, p_user.user_id)
            if not prov:
                prov = Provider(
                    provider_id=p_user.user_id,
                    business_name=spec["business_name"],
                    bio=spec["bio"],
                    experience_years=spec["experience_years"],
                    hourly_rate=spec["hourly_rate"],
                    approval_status=spec["approval_status"],
                    approved_by=admin_user.user_id
                    if spec["approval_status"] == ApprovalStatus.APPROVED
                    else None,
                    approved_at=datetime.now(timezone.utc).replace(tzinfo=None)
                    if spec["approval_status"] == ApprovalStatus.APPROVED
                    else None,
                    nic=spec["nic"],
                    nic_verified=spec["nic_verified"],
                    nic_status=spec["nic_status"],
                    police_clearance=spec["police_clearance"],
                    trade=spec["trade"],
                    location=spec["location"],
                    city=spec["city"],
                    province=spec["province"],
                    service_categories=[categories[spec["cat_key"]]],
                )
                db.add(prov)
                db.flush()
            providers_map[spec["email"]] = prov

        # 5. Service Requests
        if db.query(ServiceRequest).count() == 0:
            sr1 = ServiceRequest(
                customer_id=cust_nimali.user_id,
                category_id=categories["Plumbing"].category_id,
                title="Urgent Kitchen Pipe Leak Repair",
                description="Main copper supply line under the kitchen sink is leaking continuously.",
                urgency=UrgencyLevel.HIGH,
                address="45 Galle Road, Colombo 03",
                city="Colombo",
                district="Colombo",
                budget_min=Decimal("3500.00"),
                budget_max=Decimal("6000.00"),
                status=RequestStatus.OPEN,
                is_flagged=False,
            )
            sr2 = ServiceRequest(
                customer_id=cust_dilshan.user_id,
                category_id=categories["AC Repair"].category_id,
                selected_provider_id=providers_map["mahesh.bandara@wedalink.lk"].provider_id,
                title="24,000 BTU Inverter AC Not Cooling",
                description="Living room split AC blowing warm air; needs refrigerant check.",
                urgency=UrgencyLevel.MEDIUM,
                address="12 Peradeniya Road, Kandy",
                city="Kandy",
                district="Kandy",
                budget_min=Decimal("5000.00"),
                budget_max=Decimal("9500.00"),
                status=RequestStatus.COMPLETED,
                is_flagged=False,
            )
            sr3 = ServiceRequest(
                customer_id=cust_nimali.user_id,
                category_id=categories["Electrician"].category_id,
                title="Suspicious Bulk Electrical Rewire Offer",
                description="Outside contact number posted in description for direct cash deal.",
                urgency=UrgencyLevel.LOW,
                address="Colombo 05",
                city="Colombo",
                district="Colombo",
                status=RequestStatus.OPEN,
                is_flagged=True,
                flag_reason="Potential off-platform solicitation detected in listing text.",
            )
            db.add_all([sr1, sr2, sr3])
            db.flush()

            # 6. Reviews (linked to completed request sr2)
            db.add(
                Review(
                    request_id=sr2.request_id,
                    reviewer_id=cust_dilshan.user_id,
                    reviewee_id=providers_map["mahesh.bandara@wedalink.lk"].provider_id,
                    rating=5,
                    comment="Mahesh arrived on time and fixed the inverter compressor quickly.",
                    is_flagged=False,
                    moderation_status="approved",
                )
            )
            db.add(
                Review(
                    request_id=sr2.request_id,
                    reviewer_id=providers_map["mahesh.bandara@wedalink.lk"].provider_id,
                    reviewee_id=cust_dilshan.user_id,
                    rating=2,
                    comment="Customer disputed final gas recharge invoice after completion.",
                    is_flagged=True,
                    flag_title="Billing Dispute Escalated",
                    flag_reason="Provider reported payment disagreement on extra refrigerant.",
                    moderation_status="flagged",
                    alert_info="Payout hold pending admin chat review",
                )
            )

        # 7. Equipment Listings
        if db.query(Equipment).count() == 0:
            mahesh_id = providers_map["mahesh.bandara@wedalink.lk"].provider_id
            kasun_id = providers_map["kasun.perera@wedalink.lk"].provider_id
            db.add_all(
                [
                    Equipment(
                        owner_provider_id=mahesh_id,
                        equipment_name="Bosch Rotary Hammer Drill",
                        model="GBH 2-26 DRE",
                        brand="Bosch",
                        category="Power Tools",
                        daily_rate=Decimal("1850.00"),
                        deposit_amount=Decimal("5000.00"),
                        location="Kurunegala",
                        district="Kurunegala",
                        pickup_location="Kurunegala Town Hub",
                        condition_description="Recently serviced, includes 3 SDS-plus bits",
                        status=EquipmentStatus.AVAILABLE,
                        approval_status=ApprovalStatus.APPROVED,
                        lockbox_pin="4829",
                    ),
                    Equipment(
                        owner_provider_id=kasun_id,
                        equipment_name="Fluke Digital Clamp Meter",
                        model="Fluke 376 FC",
                        brand="Fluke",
                        category="Diagnostic Tools",
                        daily_rate=Decimal("2400.00"),
                        deposit_amount=Decimal("8000.00"),
                        location="Colombo 07",
                        district="Colombo",
                        pickup_location="Colombo 07 Lockbox",
                        condition_description="Calibrated 2026, True-RMS AC/DC",
                        status=EquipmentStatus.IN_RENT,
                        approval_status=ApprovalStatus.APPROVED,
                        lockbox_pin="9104",
                    ),
                    Equipment(
                        owner_provider_id=kasun_id,
                        equipment_name="Unverified Scaffolding Tower",
                        model="ALU-6M",
                        brand="Generic",
                        category="Access Equipment",
                        daily_rate=Decimal("3200.00"),
                        deposit_amount=Decimal("10000.00"),
                        location="Nugegoda",
                        district="Colombo",
                        status=EquipmentStatus.RETURN_PENDING,
                        approval_status=ApprovalStatus.PENDING,
                        is_flagged=True,
                        flag_reason="Missing safety inspection certificate",
                    ),
                ]
            )

        # 8. Initial Admin Audit Log
        if db.query(AdminLog).count() == 0:
            db.add(
                AdminLog(
                    admin_id=admin_user.user_id,
                    target_user_id=providers_map["mahesh.bandara@wedalink.lk"].provider_id,
                    action_type="provider_approve",
                    target_type="provider",
                    target_id=providers_map["mahesh.bandara@wedalink.lk"].provider_id,
                    reason="NVQ Level 4 & NIC verified",
                    category="approvals",
                    action_label="Approved Provider",
                    target_title="Mahesh Bandara",
                    target_sub="AC Tech · Kurunegala",
                    status="approved",
                )
            )

        db.commit()
        print("WedaLink database seeded successfully.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
