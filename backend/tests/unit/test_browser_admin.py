"""Opt-in real PHP/browser smoke test against disposable FastAPI/SQLite data."""
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
import httpx
import pytest


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


@pytest.mark.browser
@pytest.mark.parametrize('browser_name,width', [('chromium', 1440), ('chromium', 390), ('firefox', 1024)])
def test_php_admin_login_csrf_moderation_and_logout(tmp_path, browser_name, width):
    if os.getenv('RUN_BROWSER_TESTS') != '1': pytest.skip('Set RUN_BROWSER_TESTS=1 for local browser fixtures')
    playwright = pytest.importorskip('playwright.sync_api')
    php = os.getenv('PHP_BINARY') or shutil.which('php')
    if not php: pytest.fail('PHP_BINARY must point to a PHP executable with curl enabled')
    root = Path(__file__).resolve().parents[3]
    api_port, php_port = free_port(), free_port()
    env = {**os.environ, 'DATABASE_URL': 'sqlite:///' + (tmp_path / 'browser-test.sqlite').as_posix(),
        'JWT_SECRET_KEY': 'browser-fixture-only-not-a-production-secret', 'GROQ_API_KEY': '',
        'RESEND_API_KEY': '', 'EXPO_ACCESS_TOKEN': '', 'MEDIA_ROOT': str(tmp_path / 'media'),
        'WEDALINK_API_URL': f'http://127.0.0.1:{api_port}/api/v1',
        'WEDALINK_SESSION_DIR': str(tmp_path / 'sessions'), 'SESSION_COOKIE_SECURE': 'false'}
    processes = []
    with (tmp_path / 'servers.log').open('w') as log:
        try:
            processes.append(subprocess.Popen([sys.executable, '-m', 'uvicorn', 'tests.e2e_server:app', '--host', '127.0.0.1', '--port', str(api_port)], cwd=root / 'backend', env=env, stdout=log, stderr=log))
            processes.append(subprocess.Popen([php, '-S', f'127.0.0.1:{php_port}', '-t', str(root / 'admin')], cwd=root, env=env, stdout=log, stderr=log))
            for _ in range(100):
                try:
                    if httpx.get(f'http://127.0.0.1:{api_port}/health').status_code == 200: break
                except httpx.RequestError: pass
                time.sleep(.1)
            else: pytest.fail('Disposable API did not start; see servers.log')
            with playwright.sync_playwright() as pw:
                browser = getattr(pw, browser_name).launch(headless=True)
                context = browser.new_context(viewport={'width': width, 'height': 900})
                context.route('https://**/*', lambda route: route.abort())
                page = context.new_page()
                page.on('dialog', lambda dialog: dialog.accept())
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                base = f'http://127.0.0.1:{php_port}'
                page.goto(base + '/index.php')
                assert '/login.php' in page.url
                page.locator('input[name=email]').fill('admin@test.lk')
                page.locator('input[name=password]').fill('AdminPass123!')
                page.locator('button[type=submit]').click()
                page.wait_for_url('**/index.php')
                rejected = context.request.post(base + '/api/actions.php?action=equipment_action&id=1&sub_action=dismiss_flag')
                assert rejected.status == 403
                rejected_get = context.request.get(base + '/api/actions.php?action=equipment_action&id=1&sub_action=dismiss_flag')
                assert rejected_get.status == 403
                page.goto(base + '/pages/equipment-rentals.php')
                page.get_by_role('button', name='Dismiss Flag', exact=False).click()
                page.wait_for_load_state('networkidle')
                assert page.get_by_role('button', name='Dismiss Flag', exact=False).count() == 0
                page.screenshot(path=str(tmp_path / f'admin-{browser_name}-{width}.png'), full_page=True)
                page.goto(base + '/pages/reviews-reports.php')
                page.get_by_role('button', name='Hide', exact=True).first.click()
                page.wait_for_load_state('networkidle')
                page.locator('.logout-btn').click()
                page.wait_for_url('**/login.php')
                assert errors == [], errors
                browser.close()
        finally:
            for process in reversed(processes):
                process.terminate()
                try: process.wait(timeout=10)
                except subprocess.TimeoutExpired: process.kill(); process.wait()
