from app.scripts.bootstrap_admin import create_admin
from app.models.ai_job import AITrainingJob
from app.models.ai_review import LabeledRequest
from tests.m1.helpers import register, bearer


def admin_headers(client, session_factory):
    with session_factory() as db:
        create_admin(db, 'AI Administrator', 'ai-admin@example.com', 'test-admin-password-123')
    login = client.post('/api/v1/auth/login', json={'email': 'ai-admin@example.com', 'password': 'test-admin-password-123'})
    return bearer(login.json()['access_token'])


def test_ai_management_auth_metrics_and_job_gate(client, session_factory):
    assert client.get('/api/v1/admin/ai/overview').status_code == 401
    customer = register(client).json()
    assert client.post('/api/v1/admin/ai/models/train', headers=bearer(customer['access_token'])).status_code == 403
    headers = admin_headers(client, session_factory)
    overview = client.get('/api/v1/admin/ai/overview', headers=headers)
    assert overview.status_code == 200
    assert overview.json()['totalClassifications'] == 0
    assert overview.json()['meanLatencyMs'] is None
    for endpoint in ['models', 'training-data', 'dataset', 'categories', 'history']:
        assert client.get('/api/v1/admin/ai/' + endpoint, headers=headers).status_code == 200
    queued = client.post('/api/v1/admin/ai/models/train', headers=headers)
    assert queued.status_code == 202
    assert queued.json()['status'] == 'queued'
    assert client.post('/api/v1/admin/ai/models/train', headers=headers).status_code == 409
    assert client.post(f"/api/v1/admin/ai/models/{queued.json()['id']}/promote", headers=headers).status_code == 409
    with session_factory() as db:
        assert db.query(AITrainingJob).one().status == 'queued'


def test_export_rejects_conflicts_and_scrubs_pii(client, session_factory):
    headers = admin_headers(client, session_factory)
    with session_factory() as db:
        db.add(LabeledRequest(input_text='pipe leak call +94771234567', suggested_category='Plumbing', confidence=1, status='approved'))
        db.commit()
    exported = client.get('/api/v1/admin/ai/approved-export', headers=headers)
    assert exported.status_code == 200
    assert '94771234567' not in exported.text
    with session_factory() as db:
        db.add(LabeledRequest(input_text='pipe leak call +94771234567', suggested_category='Electrical', confidence=1, status='approved'))
        db.commit()
    assert client.get('/api/v1/admin/ai/approved-export', headers=headers).status_code == 409
