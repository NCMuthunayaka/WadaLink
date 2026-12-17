"""Synthetic regression scenarios, not independent human evaluation."""
import pytest
from app.ai.context import urgency_assessment, language
from app.ai.keyword_fallback import CATEGORY_RULES, classify_text
from app.ai.retrieval import retrieval
from app.models.ai_review import UnmatchedRequest, LabeledRequest
from app.models.service_category import ServiceCategory
from app.models.service_request import ServiceRequest
from tests.m1.helpers import register, bearer


@pytest.mark.parametrize('text', ['Install a smoke detector', 'There is no gas leak', 'Replace the fire alarm'])
def test_routine_or_negated_hazards(text):
    assert urgency_assessment(text)['suggestedUrgency'] == 'medium'


def test_active_hazard_and_no_fabricated_estimates():
    result = classify_text('There is a gas leak under my sink')
    assert result['urgency'] == 'emergency'
    assert result['details']['costRange'] is None
    assert result['details']['durationHours'] is None
    assert 'rootCause' not in result['details']


def test_all_supported_keyword_categories():
    assert len(set(CATEGORY_RULES) - {'General Maintenance'}) == 23
    for category, keywords in CATEGORY_RULES.items():
        if category != 'General Maintenance':
            assert classify_text('Please help with ' + keywords[0])['category'] == category


def test_hierarchy_respects_parent():
    assert retrieval().subcategory('tap is dripping all night', 'Plumbing')['name'] == 'Leak repair'
    assert retrieval().subcategory('tap is dripping all night', 'Electrical') is None
    assert language('සිංහල') == 'si'
    assert language('தமிழ்') == 'ta'


def test_manual_selection_preserves_urgency_and_avoids_queue(client, session_factory):
    customer = register(client).json()
    with session_factory() as db:
        category = ServiceCategory(category_name='Plumbing', is_active=True)
        db.add(category)
        db.commit()
        category_id = category.category_id
    headers = bearer(customer['access_token'])
    created = client.post('/api/v1/requests', headers=headers, json={'title': 'Help', 'description': 'There is a gas leak', 'address': 'Test', 'urgency': 'low', 'categoryId': category_id, 'manualReview': True})
    assert created.status_code == 200
    assert created.json()['urgency'] == 'low'
    request_id = created.json()['id']
    with session_factory() as db:
        assert db.query(UnmatchedRequest).count() == 0
    confirmed = client.post(f'/api/v1/requests/{request_id}/classification/feedback', headers=headers, json={'categoryId': category_id})
    assert confirmed.status_code == 200
    with session_factory() as db:
        assert db.query(LabeledRequest).one().status == 'pending'


def test_clarification_is_bounded_and_keeps_one_request(client, session_factory, monkeypatch):
    monkeypatch.setattr('app.ai.pipeline.groq_classify', lambda *_: None)
    customer = register(client).json()
    headers = bearer(customer['access_token'])
    created = client.post('/api/v1/requests', headers=headers, json={'title': 'Help', 'description': 'Something mysterious is wrong', 'address': 'Test'})
    request_id = created.json()['id']
    for _ in range(2):
        assert client.post(f'/api/v1/requests/{request_id}/clarify', headers=headers, json={'answer': 'I am unsure'}).status_code == 200
    assert client.post(f'/api/v1/requests/{request_id}/clarify', headers=headers, json={'answer': 'Still unsure'}).status_code == 409
    with session_factory() as db:
        assert db.query(ServiceRequest).count() == 1
        assert db.query(ServiceRequest).one().description == 'Something mysterious is wrong'
