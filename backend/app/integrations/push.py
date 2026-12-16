import os
import httpx

BASE = 'https://exp.host/--/api/v2/push'


class DeviceNotRegistered(Exception):
    pass


def _post(path, payload):
    headers = {'Accept': 'application/json'}
    if os.getenv('EXPO_ACCESS_TOKEN'):
        headers['Authorization'] = 'Bearer ' + os.environ['EXPO_ACCESS_TOKEN']
    response = httpx.post(BASE + path, json=payload, headers=headers, timeout=10)
    response.raise_for_status()
    result = response.json()
    if result.get('errors'):
        raise RuntimeError('Push service rejected the request')
    return result['data']


def _check(result):
    if result.get('status') != 'ok':
        if result.get('details', {}).get('error') == 'DeviceNotRegistered':
            raise DeviceNotRegistered()
        raise RuntimeError('Push delivery failed')


def send_push(token, notification_id):
    result = _post('/send', {'to': token, 'title': 'WedaLink update',
        'body': 'Open the app to view your latest notification.',
        'data': {'notificationId': notification_id}, 'channelId': 'default'})
    _check(result)
    return result['id']


def check_receipt(ticket_id):
    receipt = _post('/getReceipts', {'ids': [ticket_id]}).get(ticket_id)
    if receipt is not None: _check(receipt)
    return receipt
