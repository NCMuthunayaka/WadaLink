from datetime import datetime, timedelta

from app.core.security import hash_password
from app.models.quotation import Quotation, QuotationStatus
from app.models.service_appointment import AppointmentStatus, ServiceAppointment
from app.models.service_category import ServiceCategory
from app.models.user import AccountStatus, User, UserRole
from tests.m1.helpers import API, PASSWORD, bearer, post_job, provider_setup, register, set_request


def test_appointments_visibility_and_my_listing(client, session_factory):
    with session_factory() as db:
        cat = ServiceCategory(category_name="HVAC", is_active=True)
        db.add(cat)
        db.commit()
        cat_id = cat.category_id

    cust = register(client, "appt_cust@example.com", "customer").json()
    outsider = register(client, "appt_other@example.com", "customer").json()
    prov_token, prov_id = provider_setup(client, session_factory, [cat_id], email="appt_prov@example.com")
    cust_id = cust["user"]["user_id"]

    job1 = post_job(client, cust["access_token"], category_id=cat_id, title="AC Tuneup")
    job2 = post_job(client, cust["access_token"], category_id=cat_id, title="Unbooked Job")
    req1_id, req2_id = int(job1["id"]), int(job2["id"])
    set_request(session_factory, req1_id, selected_provider_id=prov_id)

    with session_factory() as db:
        q = Quotation(
            request_id=req1_id,
            provider_id=prov_id,
            proposed_price=4000,
            status=QuotationStatus.ACCEPTED,
        )
        db.add(q)
        db.flush()
        appt = ServiceAppointment(
            request_id=req1_id,
            quotation_id=q.quotation_id,
            customer_id=cust_id,
            provider_id=prov_id,
            scheduled_at=datetime(2026, 8, 1, 10, 0, 0),
            status=AppointmentStatus.BOOKED,
        )
        admin = User(
            full_name="Admin",
            email="appt_admin@example.com",
            password_hash=hash_password(PASSWORD),
            role=UserRole.ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        db.add_all([appt, admin])
        db.commit()

    # Customer and selected provider can fetch the request's appointment
    c_res = client.get(f"{API}/appointments/request/{req1_id}", headers=bearer(cust["access_token"]))
    p_res = client.get(f"{API}/appointments/request/{req1_id}", headers=bearer(prov_token))
    assert c_res.status_code == 200
    assert p_res.status_code == 200
    assert c_res.json()["requestId"] == str(req1_id)
    assert c_res.json()["status"] == "booked"

    # Request with no appointment returns 404
    assert client.get(f"{API}/appointments/request/{req2_id}", headers=bearer(cust["access_token"])).status_code == 404

    # Outsider gets 404
    assert client.get(f"{API}/appointments/request/{req1_id}", headers=bearer(outsider["access_token"])).status_code == 404

    # Admin role is forbidden on customer/provider endpoints
    admin_token = client.post(
        f"{API}/auth/login",
        json={"email": "appt_admin@example.com", "password": PASSWORD},
    ).json()["access_token"]
    assert client.get(f"{API}/appointments/my", headers=bearer(admin_token)).status_code == 403

    # /appointments/my scopes properly for customer, provider, and outsider
    assert len(client.get(f"{API}/appointments/my", headers=bearer(cust["access_token"])).json()) == 1
    assert len(client.get(f"{API}/appointments/my", headers=bearer(prov_token)).json()) == 1
    assert client.get(f"{API}/appointments/my", headers=bearer(outsider["access_token"])).json() == []
