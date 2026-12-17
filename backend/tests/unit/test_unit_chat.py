from app.models.notification import Notification
from app.models.service_category import ServiceCategory
from tests.m1.helpers import API, bearer, post_job, provider_setup, register, set_request


def _seed_category(session_factory):
    with session_factory() as db:
        cat = ServiceCategory(category_name="Plumbing", is_active=True)
        db.add(cat)
        db.commit()
        return cat.category_id


def test_chat_access_control_messaging_and_notifications(client, session_factory):
    cat_id = _seed_category(session_factory)
    customer = register(client, "chat_cust@example.com", "customer").json()
    outsider = register(client, "chat_other@example.com", "customer").json()
    prov_token, prov_id = provider_setup(client, session_factory, [cat_id], email="chat_prov@example.com")

    job = post_job(client, customer["access_token"], category_id=cat_id)
    req_id = int(job["id"])

    # Before provider selection, nobody can access chat
    assert client.get(f"{API}/chat/{req_id}", headers=bearer(customer["access_token"])).status_code == 403
    assert client.post(
        f"{API}/chat/{req_id}",
        json={"text": "Hello?"},
        headers=bearer(customer["access_token"]),
    ).status_code == 403

    # Select provider on request
    set_request(session_factory, req_id, selected_provider_id=prov_id)

    # Outsider is still blocked
    assert client.get(f"{API}/chat/{req_id}", headers=bearer(outsider["access_token"])).status_code == 403
    assert client.post(
        f"{API}/chat/{req_id}",
        json={"text": "Snooping"},
        headers=bearer(outsider["access_token"]),
    ).status_code == 403

    # Blank whitespace-only message rejected
    blank = client.post(
        f"{API}/chat/{req_id}",
        json={"text": "   "},
        headers=bearer(customer["access_token"]),
    )
    assert blank.status_code == 422

    # Customer sends message -> trimmed, persisted, notifies provider
    sent1 = client.post(
        f"{API}/chat/{req_id}",
        json={"text": "  Please arrive at 10am  "},
        headers=bearer(customer["access_token"]),
    )
    assert sent1.status_code == 201
    assert sent1.json()["text"] == "Please arrive at 10am"
    assert sent1.json()["senderId"] == customer["user"]["user_id"]

    # Provider replies -> notifies customer
    sent2 = client.post(
        f"{API}/chat/{req_id}",
        json={"text": "On my way"},
        headers=bearer(prov_token),
    )
    assert sent2.status_code == 201
    assert sent2.json()["senderId"] == prov_id

    # Both participants see messages in chronological order
    thread = client.get(f"{API}/chat/{req_id}", headers=bearer(prov_token))
    assert thread.status_code == 200
    assert [m["text"] for m in thread.json()] == ["Please arrive at 10am", "On my way"]

    with session_factory() as db:
        prov_notifs = db.query(Notification).filter_by(user_id=prov_id, event_type="message_received").all()
        cust_notifs = db.query(Notification).filter_by(
            user_id=customer["user"]["user_id"], event_type="message_received"
        ).all()
        assert len(prov_notifs) == 1
        assert len(cust_notifs) == 1
