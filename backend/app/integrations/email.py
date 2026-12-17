"""Resend transport; marketplace transactions never perform network I/O."""
import os
import httpx


def is_resend_configured() -> bool:
    return bool(os.getenv('RESEND_API_KEY') and os.getenv('EMAIL_FROM'))


def _post_resend(payload: dict, idempotency_key: str | None = None):
    api_key, sender = os.getenv('RESEND_API_KEY'), os.getenv('EMAIL_FROM')
    if not api_key or not sender:
        raise RuntimeError('Resend is not configured')
    headers = {'Authorization': 'Bearer ' + api_key}
    if idempotency_key:
        headers['Idempotency-Key'] = idempotency_key
    response = httpx.post(
        'https://api.resend.com/emails',
        timeout=10,
        headers=headers,
        json={'from': sender, **payload},
    )
    response.raise_for_status()
    if not response.json().get('id'):
        raise RuntimeError('Resend did not acknowledge the message')


def send_email(destination: str, title: str, delivery_key: str):
    _post_resend(
        {
            'to': [destination],
            'subject': 'WedaLink activity update',
            'text': 'There is a new update in your WedaLink account. Open the app and visit Notifications to view it. You can turn off email updates in your account notification preferences.',
        },
        idempotency_key='wedalink/' + str(delivery_key),
    )


def send_password_reset_email(destination: str, code: str, expires_minutes: int = 15):
    """Send a one-time password reset code via Resend."""
    _post_resend(
        {
            'to': [destination],
            'subject': 'WedaLink password reset code',
            'text': (
                f'Your WedaLink password reset code is: {code}\n\n'
                f'This code expires in {expires_minutes} minutes. '
                'If you did not request a password reset, you can safely ignore this email.'
            ),
            'html': (
                '<p>Your WedaLink password reset code is:</p>'
                f'<p style="font-size:24px;font-weight:700;letter-spacing:4px;">{code}</p>'
                f'<p>This code expires in {expires_minutes} minutes. '
                'If you did not request a password reset, you can safely ignore this email.</p>'
            ),
        },
    )
