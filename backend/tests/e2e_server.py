"""Disposable browser-test API. Never point this module at a real database."""
import os
from pathlib import Path
from sqlalchemy.engine import make_url

url = make_url(os.environ['DATABASE_URL'])
if url.get_backend_name() != 'sqlite' or Path(url.database).name != 'browser-test.sqlite':
    raise RuntimeError('Browser fixture requires its disposable SQLite file')

from app.main import app
from app.models.base import Base, engine, SessionLocal
from tests.unit.test_admin_panel_api import _seed_admin_test_data

Base.metadata.create_all(engine)
with SessionLocal() as db:
    _seed_admin_test_data(db)
