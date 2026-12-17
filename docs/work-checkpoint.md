# Work checkpoint - 2026-12-16

Priority 2 user-flow code changes are implemented at `19b4d83`, and the backend pytest suite plus static/lint/build checks have been rerun against the current code (`130 passed, 4 skipped`). Opt-in Playwright browser tests (`3`), PostgreSQL contention (`1`), and device E2E functional journeys remain deferred/skipped locally.

## Progress against the eight priorities

| Priority | Status | Implemented at this checkpoint | Remaining |
|---|---|---|---|
| 1. Current failures | Complete | Classifier path points inside the repository; duplicate admin equipment/review functions and listener registrations removed. Backend tests and admin lint pass. | None for the two original failures. |
| 2. Complete flows | Implemented; API tests pass, UI journeys pending | Quotation API/mobile contract aligned; selection retries and duplicate guards; booking-to-job/chat navigation in both stacks; submission confirmation and optional duration; completed-job reviews; rental overdue/job links; actionable notifications and chat alerts; persisted admin moderation refresh. Backend suite (`130 passed, 4 skipped`) and client static checks pass. | Browser fixtures (`RUN_BROWSER_TESTS=1`), customer/provider device journeys, accessibility and browser matrix. |
| 3. Functional gaps | Partial | Job-linked rentals through mobile/API; expiry conflict recheck before owner acceptance; cancellation reloads state under lock; admin actions recalculate equipment state; daily overdue reminders with no automatic penalty. User selected existing 23 categories. | Run PostgreSQL concurrency test, validate overdue scheduling and rental behavior on devices; reconcile proposal taxonomy wording. |
| 4. Security/reliability | Partial | PHP CSRF checks, session hardening, escaped inline arguments, real logout POST; rental phone fields redacted; notification ownership checks; bounded login/request rate limits; API/transport tests. | Full endpoint and privacy audit, CSRF/browser verification, security scan/load testing, shared limiter before multiple API workers. |
| 5. Integrations | Partial | Resend email transport, Expo push registration/receipts, opt-in settings, transactional delivery queue, retry worker, device removal on logout. | Configure verified Resend sender/API key and Expo/EAS credentials, test delivery on devices; specify lockbox vendor/API and implement issuance/revocation. Verify native maps and durable media backups. |
| 6. AI evaluation | Partial | Model path fixed; offline synthetic evaluation rerun and saved; ranking smoke rerun. | Independent human-labelled data, unsupported-request data, ranking relevance judgments, and final evaluation. No claim of independent accuracy or ranking superiority. |
| 7. Deployment | Partial | Dockerfiles, local Compose stack, migration service, durable database/media volumes, worker and optional overdue command, GitHub Actions checks and PostgreSQL service. | Execute container build/start and migrations; hosting/TLS/domain, smoke/monitoring/restore checks, branch protection and first CI outcome. Docker engine was unavailable locally. |
| 8. Submission evidence | Pending | Audit and this handoff updated; synthetic reports saved. | Architecture/ER/use-case/sequence diagrams, complete manuals/setup guide, test report, final report/slides/demo, contribution evidence, user acceptance and signed journal/approvals. |

## Confirmed choices

- Keep the existing mobile app, PHP operations admin, React AI admin and PostgreSQL implementation.
- Use the existing 23 top-level service categories for this release.
- Email provider: Resend. Push: Expo. Lockboxes are requested, but vendor/hardware/API details have not been supplied.
- Prepare Docker deployment; choose hosting later. Payments have not been implemented.

## Current validation (`19b4d83`)

Updated `audit_report.md` checklist coverage stands at **61.7%** (161 DONE, 57 PARTIAL, 79 MISSING, 10 CANNOT VERIFY out of 307 items; up from the 59.0% baseline at `c8725be`). This reflects repository implementation and automated test/static checks, not live deployment or device readiness.

| Check | Result |
|---|---|
| Backend `python -m pytest -q -p no:cacheprovider` | 130 passed, 4 skipped, 1 Starlette/httpx deprecation warning (31.51s) |
| Admin `npm run lint` / `npm run build` | Both pass (18 Vite modules transformed) |
| Mobile `npm run typecheck` / `npm run lint` | Pass; 0 errors, 16 warnings |
| PHP `php -l` | All 14 PHP application files (and `admin/Dockerfile.php`) pass |
| Alembic `heads` | Single source head `j401fg23hi45` |
| `docker compose config --quiet` | Pass with dummy validation-only secrets |
| `git diff --check` | Pass |
| Browser tests | Three cases skipped (`RUN_BROWSER_TESTS=1` / Playwright browsers not installed locally) |
| PostgreSQL contention | One case skipped (`TEST_POSTGRES_URL` / local Docker engine unavailable) |

No live deployment, migration, email, push or hardware operation was performed. Test notifications use mocked transports. Synthetic fixture metrics are model/keyword/combined in-scope accuracy 1.0; unsupported-input false acceptance is 0.6667 / 0.5 / 0.0 respectively. The combined fixture has 12 in-scope and 12 unsupported examples; these are authored regression examples, not an independent performance estimate. Weighted ranking and price-only sorting tie on both smoke scenarios.

## How to resume verification

From `backend`, install `requirements-dev.txt`, then install Playwright Chromium and Firefox. Set `RUN_BROWSER_TESTS=1`; on Windows set `PHP_BINARY=C:/xampp/php/php.exe`. Run `python -m pytest -m browser -q`. The fixture starts disposable SQLite/FastAPI/PHP servers and does not touch the configured application database.

Set `TEST_POSTGRES_URL` to a disposable local PostgreSQL database whose name ends in `_test`, then run `python -m pytest -m postgres -q`. This test creates and removes only a uniquely named test schema. It rejects remote hosts/non-test database names. CI is configured to supply its own test PostgreSQL service.

For Docker, copy root `.env.example` to an untracked `.env`, generate separate URL-safe database/JWT secrets, and configure CORS/API URLs. `docker compose up --build -d` prepares the local stack after the Docker engine is available. It runs migrations on its own Compose database; do not substitute a shared production database without a reviewed migration/backup plan. Build/runtime behavior is not yet verified.

The email/push changes require migration `j401fg23hi45`. Configure `RESEND_API_KEY` and a verified `EMAIL_FROM`, plus Expo credentials and `EXPO_PUBLIC_EAS_PROJECT_ID` for a native build. The API creates outbox entries only for opted-in users/devices. Run `python -m app.scripts.deliver_notifications` separately. `sent` means the provider accepted delivery (or the push receipt succeeded), not that the user read the message. Resend retries reuse a unique idempotency key; push transport remains at-least-once if the process exits between provider acceptance and transaction commit. External payloads deliberately contain generic text, not job details. Inspect failed rows before retrying; do not silently mark them successful.

Run `python -m app.scripts.notify_overdue` daily (or `docker compose --profile maintenance run --rm overdue`). It emits at most one reminder per overdue rental per day. Scheduling this command remains deployment work. No automatic penalty or physical lock operation is implemented.

API rate limits are process-local; the Compose API uses one worker. Add a shared gateway/store before horizontal scaling. Only trust explicitly configured proxy addresses. Local Compose ports bind to loopback; a production TLS reverse proxy and device-accessible API URL remain necessary. Local media volumes need off-host backups and restore testing.

Functional verification for priority 2 remains deferred until the user asks to resume it. Future implementation work can continue with the remaining priorities above when requested. Do not mark external evidence (human evaluations, credentials, hardware, signatures) complete without obtaining and verifying it.
