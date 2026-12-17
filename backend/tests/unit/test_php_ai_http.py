"""Real PHP/FastAPI HTTP integration against disposable synthetic SQLite fixtures."""
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
import httpx
import pytest
from tests.unit.test_browser_admin import free_port


def test_php_ai_sections_and_csrf(tmp_path):
    php = os.getenv('PHP_BINARY') or shutil.which('php')
    if not php:
        pytest.skip('Set PHP_BINARY to validate actual PHP integration')
    root = Path(__file__).resolve().parents[3]
    api_port, php_port = free_port(), free_port()
    env = {**os.environ, 'DATABASE_URL': 'sqlite:///' + (tmp_path / 'browser-test.sqlite').as_posix(),
           'JWT_SECRET_KEY': 'disposable-http-fixture-only-at-least-32-chars', 'GROQ_API_KEY': '', 'AI_ALLOW_EXTERNAL': 'false',
           'RESEND_API_KEY': '', 'EXPO_ACCESS_TOKEN': '', 'MEDIA_ROOT': str(tmp_path / 'media'),
           'WEDALINK_API_URL': f'http://127.0.0.1:{api_port}/api/v1',
           'WEDALINK_SESSION_DIR': str(tmp_path / 'sessions'), 'SESSION_COOKIE_SECURE': 'false'}
    processes = []
    with (tmp_path / 'servers.log').open('w') as log:
        try:
            processes.append(subprocess.Popen([sys.executable, '-m', 'uvicorn', 'tests.e2e_server:app', '--host', '127.0.0.1', '--port', str(api_port)], cwd=root / 'backend', env=env, stdout=log, stderr=log))
            processes.append(subprocess.Popen([php, '-S', f'127.0.0.1:{php_port}', '-t', str(root / 'admin')], cwd=root, env=env, stdout=log, stderr=log))
            for _ in range(120):
                try:
                    if httpx.get(f'http://127.0.0.1:{api_port}/health', timeout=1).status_code == 200:
                        break
                except httpx.RequestError:
                    pass
                time.sleep(.1)
            else:
                pytest.fail('Disposable API did not start')
            with httpx.Client(base_url=f'http://127.0.0.1:{php_port}', follow_redirects=True) as browser:
                login = browser.get('/ai.php')
                assert login.url.path == '/login.php'
                csrf = re.search(r'name="csrf_token" value="([^"]+)"', login.text).group(1)
                logged_in = browser.post('/login.php', data={'email': 'admin@test.lk', 'password': 'AdminPass123!', 'csrf_token': csrf})
                assert logged_in.url.path == '/index.php'
                for section in ['overview', 'reviews', 'unmatched', 'categories', 'training', 'models']:
                    page = browser.get('/ai.php', params={'section': section})
                    assert page.status_code == 200
                    assert 'Backend data unavailable' not in page.text
                    assert 'Fatal error' not in page.text
                    assert '<main' in page.text
                assert browser.post('/ai.php?section=models', data={'action': 'train'}).status_code == 403
                page = browser.get('/ai.php?section=models')
                csrf = re.search(r'name="csrf_token" value="([^"]+)"', page.text).group(1)
                queued = browser.post('/ai.php?section=models', data={'action': 'train', 'csrf_token': csrf})
                assert 'Training queued.' in queued.text
                assert 'queued' in queued.text
        finally:
            for process in reversed(processes):
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
