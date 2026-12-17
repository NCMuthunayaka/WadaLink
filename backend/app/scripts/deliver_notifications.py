"""Run separately from the API: python -m app.scripts.deliver_notifications."""
import argparse
import logging
import time
from app.models.base import SessionLocal
import app.models
from app.services.delivery_service import deliver_one


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--once', action='store_true')
    args = parser.parse_args()
    while True:
        try:
            with SessionLocal() as db:
                processed = deliver_one(db)
        except Exception as exc:
            logging.error('Notification worker transaction failed: %s', type(exc).__name__)
            processed = False
        if args.once: break
        if not processed: time.sleep(5)


if __name__ == '__main__': main()
