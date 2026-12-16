"""Resend transport; marketplace transactions never perform network I/O."""
import os
import httpx


def send_email(destination: str, title: str, delivery_key: str):
    api_key, sender = os.getenv('RESEND_API_KEY'), os.getenv('EMAIL_FROM')
    if not api_key or not sender:
        raise RuntimeError('Resend is not configured')
    response = httpx.post('https://api.resend.com/emails', timeout=10,
        headers={'Authorization': 'Bearer ' + api_key, 'Idempotency-Key': 'wedalink/' + str(delivery_key)},
        json={'from': sender, 'to': [destination], 'subject': 'WedaLink activity update',
              'text': 'There is a new update in your WedaLink account. Open the app and visit Notifications to view it. You can turn off email updates in your account notification preferences.'})
    response.raise_for_status()
    if not response.json().get('id'):
        raise RuntimeError('Resend did not acknowledge the message')
