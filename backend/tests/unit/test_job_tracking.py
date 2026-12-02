from datetime import datetime

from tests.m1.helpers import API, bearer, post_job, provider_setup, register, register_provider


def test_selected_provider_location_is_visible_only_to_job_participants(
    client,
    session_factory,
):
    provider_token, provider_id = provider_setup(
        client,
        session_factory,
        [],
        email="tracking-provider@example.com",
    )
    customer = register(client, "tracking-customer@example.com").json()
    customer_token = customer["access_token"]
    request = post_job(
        client,
        customer_token,
        latitude=6.91,
        longitude=79.86,
    )
    quotation = client.post(
        f"{API}/quotations",
        headers=bearer(provider_token),
        json={
            "request_id": int(request["id"]),
            "proposed_price": 2500,
            "available_from": datetime.now().isoformat(),
        },
    )
    assert quotation.status_code == 201
    selected = client.post(
        f"{API}/quotations/request/{request['id']}/select/{quotation.json()['id']}",
        headers=bearer(customer_token),
    )
    assert selected.status_code == 200

    before_location = client.get(
        f"{API}/requests/{request['id']}/tracking",
        headers=bearer(customer_token),
    )
    assert before_location.status_code == 200
    assert before_location.json()["serviceLocation"]["latitude"] == 6.91
    assert before_location.json()["events"][0]["type"] == "provider_assigned"

    shared = client.post(
        f"{API}/providers/jobs/{request['id']}/location",
        headers=bearer(provider_token),
        json={"latitude": 6.92, "longitude": 79.87, "eta_minutes": 18},
    )
    assert shared.status_code == 200
    assert shared.json()["etaMinutes"] == 18

    tracking = client.get(
        f"{API}/requests/{request['id']}/tracking",
        headers=bearer(customer_token),
    )
    assert tracking.json()["providerLocation"]["latitude"] == 6.92
    assert tracking.json()["providerLocation"]["longitude"] == 79.87

    stranger = register(client, "tracking-stranger@example.com").json()
    assert client.get(
        f"{API}/requests/{request['id']}/tracking",
        headers=bearer(stranger["access_token"]),
    ).status_code == 404
    other_provider = register_provider(
        client,
        session_factory,
        "tracking-other@example.com",
    )
    unauthorized = client.post(
        f"{API}/providers/jobs/{request['id']}/location",
        headers=bearer(other_provider["access_token"]),
        json={"latitude": 6.92, "longitude": 79.87},
    )
    assert unauthorized.status_code == 404

    completed = client.post(
        f"{API}/providers/jobs/{request['id']}/complete",
        headers=bearer(provider_token),
    )
    assert completed.status_code == 409
    started = client.post(
        f"{API}/providers/jobs/{request['id']}/start",
        headers=bearer(provider_token),
    )
    assert started.status_code == 200
    completed = client.post(
        f"{API}/providers/jobs/{request['id']}/complete",
        headers=bearer(provider_token),
    )
    assert completed.status_code == 200
    after_completion = client.get(
        f"{API}/requests/{request['id']}/tracking",
        headers=bearer(customer_token),
    )
    assert after_completion.json()["providerLocation"] is None
    assert [event["type"] for event in after_completion.json()["events"]] == [
        "provider_assigned",
        "work_started",
        "work_completed",
    ]


def test_location_payload_rejects_out_of_range_coordinates(client, session_factory):
    provider_token, _ = provider_setup(
        client,
        session_factory,
        [],
        email="tracking-invalid@example.com",
    )
    response = client.post(
        f"{API}/providers/jobs/9999/location",
        headers=bearer(provider_token),
        json={"latitude": 100, "longitude": 0},
    )
    assert response.status_code == 422
