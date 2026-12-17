"""Opt-in contention test in a disposable schema on a LOCAL test database."""
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from datetime import datetime, timedelta
import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker
from app.models.base import Base
from app.models.user import User, UserRole, AccountStatus
from app.models.customer import Customer
from app.models.provider import Provider, ApprovalStatus
from app.models.equipment import Equipment
from app.schemas.equipment_reservation import ReservationCreate
from app.services.reservation_service import ReservationService


@pytest.mark.postgres
def test_simultaneous_reservations_allow_exactly_one():
    url = os.getenv('TEST_POSTGRES_URL')
    if not url: pytest.skip('Set TEST_POSTGRES_URL to a disposable local *_test database')
    parsed = make_url(url)
    if parsed.host not in {'localhost', '127.0.0.1', 'postgres'} or not parsed.database.endswith('_test'):
        pytest.fail('Refusing to run outside a local *_test database')
    schema = 'test_' + uuid.uuid4().hex
    control = create_engine(url)
    with control.begin() as connection: connection.execute(text(f'CREATE SCHEMA {schema}'))
    engine = create_engine(url, connect_args={'options': f'-csearch_path={schema} -cstatement_timeout=10000'})
    try:
        Base.metadata.create_all(engine)
        sessions = sessionmaker(engine, autoflush=False)
        with sessions() as db:
            for uid, role in [(1, UserRole.PROVIDER), (2, UserRole.CUSTOMER), (3, UserRole.CUSTOMER)]:
                db.add(User(user_id=uid, full_name='Concurrency Test', email=f'{uid}@example.com', password_hash='test', role=role, account_status=AccountStatus.ACTIVE))
            db.flush()
            db.add_all([Provider(provider_id=1, approval_status=ApprovalStatus.APPROVED), Customer(customer_id=2), Customer(customer_id=3)])
            db.flush()
            db.add(Equipment(equipment_id=1, owner_provider_id=1, equipment_name='Concurrency drill', category='Tools', daily_rate=100, approval_status=ApprovalStatus.APPROVED))
            db.commit()
        barrier = Barrier(2)
        start = datetime.now() + timedelta(days=1)
        def reserve(customer_id):
            with sessions() as db:
                barrier.wait(timeout=10)
                try:
                    ReservationService.create_reservation(db, ReservationCreate(equipment_id=1, start_date=start, end_date=start + timedelta(days=1)), customer_id)
                    return 201
                except HTTPException as exc:
                    db.rollback()
                    return exc.status_code
        with ThreadPoolExecutor(max_workers=2) as pool:
            assert sorted(pool.map(reserve, [2, 3])) == [201, 409]
    finally:
        engine.dispose()
        with control.begin() as connection: connection.execute(text(f'DROP SCHEMA {schema} CASCADE'))
        control.dispose()
