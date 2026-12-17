# Implementation checkpoint & audit report - 2026-12-16

**Priority 1 is complete; Priority 2 user-flow implementation is in place and backend/static checks have been rerun on the current code (`19b4d83`).** Browser, device, and live PostgreSQL functional verification remain deferred/skipped locally. See [work-checkpoint.md](docs/work-checkpoint.md) for priority-by-priority status, configuration, and resume commands.

- **Priority 1 (original failures) complete:** classifier model path corrected (`parents[3]` inside repository); duplicate `setupEquipmentFilters` / admin JS functions and listener registrations removed. Both original blockers now pass.
- **Current validation (`19b4d83`):** **130 backend tests passed, 4 skipped** (3 opt-in Playwright browser cases and 1 opt-in PostgreSQL contention case); admin `npm run lint` and `npm run build` pass; mobile `npm run typecheck` passes and `npm run lint` completes with **0 errors and 16 warnings**; all **14 PHP application files** (and `admin/Dockerfile.php`) pass `php -l`; Alembic reports single source head **`j401fg23hi45`**; `docker compose config --quiet` passes with validation-only secrets; `git diff --check` passes.
- **Follow-up implementation included at `19b4d83`:**
  - **Quotation, booking & job flows:** quotation response fields (`providerName`, `lineItems`) aligned with mobile screens; selection validates active/approved provider status and handles retries/duplicate taps; booking confirmation works from both navigation stacks and opens the job/chat; provider submission supports saved state and optional duration; completed jobs link to reviews; account-status refresh failures are visible.
  - **Notifications & chat:** notifications include `related_request_id` (`requestId`) and route to the relevant job, quotation, chat, or rentals screen; sending a chat message creates a `message_received` notification for the recipient and rejects blank messages (`422`).
  - **Rentals & overdue handling:** job-linked reservations (`related_request_id`) implemented across schema, service, and mobile screens; expired pending holds are rechecked before owner acceptance; cancellation reloads locked state; `notify_overdue.py` emits idempotent daily non-financial overdue reminders (`overdue` flag shown in API and mobile).
  - **Security & privacy:** PHP admin enforces session hardening, strict cookie settings, escaped inline arguments, POST logout, and `X-CSRF-TOKEN` / `csrf_token` validation on state-changing actions; PHP moderation reloads persisted state and counters; rental responses redact `owner_phone` and `renter_phone` (`None`); process-local bounded rate limiting (`WindowLimiter`) throttles login/register (20/min/IP) and request creation (30/min/IP) and sets security headers.
  - **Opt-in external delivery & infrastructure:** transactional outbox (`NotificationDelivery`, `deliver_notifications.py`) supports opt-in Resend email and Expo push registration/receipts (`j401fg23hi45`) without network I/O inside marketplace transactions; Dockerfiles, `docker-compose.yml`, root `.env.example`, and `.github/workflows/ci.yml` prepared.
- **Confirmed scope:** existing 23 top-level categories; PostgreSQL + mobile + PHP/React admin retained; Resend email and Expo push; lockboxes pending vendor/API details; Docker prepared with hosting deferred; payments not implemented.
- **Still unfinished:** live Resend/Expo/maps/lockbox credentials and delivery, Playwright browser runs, device journeys, PostgreSQL simultaneous contention test, Docker container execution and hosting deployment, independent human AI evaluation data, and formal project/acceptance deliverables.

# Current audit summary - 2026-12-16

| Section | Items | DONE | PARTIAL | MISSING | CANNOT VERIFY | Completion |
|---|---:|---:|---:|---:|---:|---:|
| 0 Decisions | 10 | 4 | 2 | 4 | 0 | 50.0% |
| 1 Foundation | 32 | 12 | 7 | 3 | 10 | 48.4% |
| 2 Module 1 | 36 | 33 | 2 | 1 | 0 | 94.4% |
| 3 Module 2 | 51 | 43 | 5 | 3 | 0 | 89.2% |
| 4 Module 3 | 29 | 27 | 2 | 0 | 0 | 96.6% |
| 5 Module 4 | 36 | 30 | 5 | 1 | 0 | 90.3% |
| 6 Integration | 10 | 3 | 7 | 0 | 0 | 65.0% |
| 7 Non-functional | 8 | 1 | 3 | 4 | 0 | 31.2% |
| 8 Security | 14 | 3 | 6 | 5 | 0 | 42.9% |
| 9 Testing | 34 | 3 | 15 | 16 | 0 | 30.9% |
| 10 CI/CD | 14 | 1 | 1 | 12 | 0 | 10.7% |
| 11 Documentation | 17 | 1 | 2 | 14 | 0 | 11.8% |
| 12 Journal | 7 | 0 | 0 | 7 | 0 | 0.0% |
| 13 Proposal fixes | 9 | 0 | 0 | 9 | 0 | 0.0% |
| **TOTAL** | **307** | **161** | **57** | **79** | **10** | **61.7%** |

## Audit basis

Audited the local `dev_nayana` working tree at commit `19b4d83` (matching `origin/dev_nayana`, and synced with `origin/develop` at `1f2cf8b` via `c8725be`) on 2026-12-16. This refresh inspects registered backend routes, services, models, migrations (`j401fg23hi45`), mobile navigation/API calls, both admin clients, CI/Docker configuration, test suites, and repository documentation, and records directly observed backend, lint, typecheck, build, PHP syntax, Alembic, and Docker Compose config runs on the current code. It does not certify live deployment, applied remote database migrations, external project records, or unrun browser/device/PostgreSQL journeys.

**DONE** means implemented with repository evidence; **PARTIAL** means implementation or validation is incomplete; **MISSING** means no sufficient repository evidence; **CANNOT VERIFY** means external evidence is required. Completion is `(DONE + 0.5 x PARTIAL) / total`; missing and unverifiable items contribute zero. Totals are calculated from the 307 checklist entries in sections 0-13. This measures checklist coverage, not production readiness.

## Current code state & remediations since the 59.0% baseline (`c8725be`)

- **Fixed original validation failures:** `ClassificationPipeline.model_path` now resolves `ml/models/service-category.joblib` inside the repository (`parents[3]`), and `admin/assets/js/admin.js` duplicate declarations/handlers were removed. Backend tests (`130 passed, 4 skipped`) and `admin` ESLint/build now pass.
- **Admin clients:** React/Vite AI review center (`admin/src/App.tsx`) and PHP operations panel (`admin/index.php`, `admin/pages/`, `admin/api/actions.php`) share FastAPI backend APIs. PHP now enforces strict session cookies, CSRF validation (`requireCsrf()`), escaped inline parameters, POST logout, and persisted moderation table/counter reloads. Browser execution via `test_browser_admin.py` is scripted for Chromium/Firefox but skipped locally pending Playwright browser installation.
- **Service requests, quotations & chat:** Provider scope changes require admin approval (`provider_scope_change.py`). Provider Jobs opens `JobDetailScreen` -> `QuotationSubmissionScreen`; quotation responses align with mobile types (`providerName`, `lineItems`), selection validates active/approved providers, booking confirmation routes to job/chat, chat messages notify the recipient and reject blanks, and `test_release_flows.py` exercises chat outsider rejection (`403`), blank rejection (`422`), and notification ownership (`404`/`200`).
- **Equipment rentals:** Reservations support optional `related_request_id` linkage to active customer jobs (validated in `ReservationService.create_reservation`, wired in `JobDetailScreen.tsx` and `EquipmentFlowScreens.tsx`, and tested in `test_release_flows.py`), redact `owner_phone`/`renter_phone` (`None`), recheck expired 24-hour pending holds before owner acceptance, and support daily non-financial overdue reminders (`notify_overdue.py`, `overdue` response/UI flag). Simultaneous PostgreSQL contention (`test_postgres_concurrency.py`) remains skipped without a local `TEST_POSTGRES_URL` database.
- **Integrations & security:** Transactional notification outbox (`NotificationDelivery`, migration `j401fg23hi45`) queues opt-in Resend email and Expo push deliveries (`deliver_notifications.py`) outside marketplace request transactions; failed transports retry with backoff without losing in-app notifications. `WindowLimiter` middleware throttles login/register and request POSTs (`429` + `Retry-After`) in a single-process memory store. Local media upload/storage (`backend/app/api/v1/media.py`) and mobile maps (`ServiceLocationPicker.tsx`, `JobTrackingMap.tsx`) exist in code; live Resend/Expo/map credentials, durable backups, and device runs remain unverified.
- **CI/CD & containers:** `.github/workflows/ci.yml` defines PostgreSQL migration/pytest and admin/mobile/PHP checks; `docker-compose.yml`, `backend/Dockerfile`, `admin/Dockerfile`, `admin/Dockerfile.php`, `deploy/admin-apache.conf`, and root `.env.example` are prepared, though container startup and remote CI runs remain unexecuted.
- **Current source migration head:** `j401fg23hi45` (upgraded from `i390ef12gh34`). No live database migration or seed script was executed during this refresh.

## Historical baseline snapshot — 2026-12-16 (`c8725be`, 59.0%)

Retained for comparison before the 10 follow-up commits (`2811e44..19b4d83`):

- Baseline totals at `c8725be`: **153 DONE, 56 PARTIAL, 88 MISSING, 10 CANNOT VERIFY (59.0%)**.
- Baseline validation failures at `c8725be`: backend failed 1/123 (`test_model_path_is_inside_repository` due to `parents[4]`); admin lint failed on duplicate `setupEquipmentFilters` at `admin/assets/js/admin.js:663`.
- Baseline gaps subsequently remediated in `2811e44..19b4d83`: classifier path, admin JS duplicate functions, PHP CSRF checks, reservation phone redaction, job-linked rentals, overdue reminder script, login/request rate limiting, opt-in Resend/Expo delivery outbox, chat/notification/rate-limit tests, and Docker/CI scaffolding.

## Historical implementation update — 2026-11-29

Archived observations from that date; moderation, map/media, and validation findings have changed as recorded above.

- **DONE** Reservation creation locks the equipment row before checking overlapping active reservations, serializing competing bookings on PostgreSQL. Reservation status updates use the same lock order and now enforce the lifecycle `pending → reserved → in_rent → return_pending → returned`, with cancellation permitted only from pending/reserved.
- **DONE** Equipment status is recalculated from remaining active reservations, so returning or cancelling one reservation cannot incorrectly make equipment available while another reservation is active. Maintenance, unavailable, and suspended listings remain protected.
- **DONE** Reservation creation notifies both renter and equipment owner; lifecycle changes notify the renter. Invalid date ranges return a validation error.
- **PARTIAL** True simultaneous booking contention has not been exercised against PostgreSQL; SQLite unit tests cover overlapping and adjacent date ranges, lifecycle rejection, and status recalculation.
- **DONE** Admin web access now authenticates against `/auth/login`, checks `/auth/me`, rejects non-admin roles, and provides sign-out. Provider approval/rejection actions are connected to the existing protected backend endpoints.
- **DONE** The first administrator can be bootstrapped using environment variables via `python -m app.scripts.bootstrap_admin`. The script requires a 12-128 character password, hashes it, refuses to promote existing non-admin accounts, and is idempotent for an existing admin.
- **DONE** Admin colors now use semantic CSS variables matching the UI design palette. Mobile feature screens already consume the shared `mobile/src/constants/theme.ts`; no feature-screen color literals were found.
- **MISSING** Service/equipment listing moderation still has no decision workflow; the existing admin listings endpoint is read-only.
- **MISSING** Payment, map/GPS, media-storage, email delivery, lockbox, and other external integrations remain unimplemented; no fake or success-shaped integration was added.
- **Validation:** backend test suite 107 passed; admin production build, lint, and browser sign-in-screen smoke check passed; mobile typecheck passed and lint completed with 21 existing warnings; `git diff --check` passed.

## Historical mobile UI usability audit — 2026-11-28

The requested mobile UI audit items were added and checked against the current implementation. `[x]` means the requested UI treatment is implemented; `[~]` means the production flow is improved but still depends on backend data or a future device-level validation pass.

- **[x]** Profile editing split into Account, Services, and More sections with shorter forms.
- **[x]** Job detail uses a visual status timeline, urgency badge, location card, and grouped actions.
- **[x]** Matching cards support provider photos with initials fallback and an expandable ranking explanation.
- **[x]** Quotation comparison supports provider names/photos with best-value and fastest comparison highlights.
- **[x]** Equipment listing is a three-step Basics, Pricing, and Handover flow with photo preview.
- **[x]** Equipment details use guided date choices instead of free-text date entry.
- **[x]** Loading screens use skeleton cards instead of a spinner-only state.
- **[x]** Landing screen has separate customer and provider entry actions.
- **[x]** Notifications, reservations, chat, provider jobs, and quotation submission received visual hierarchy and clearer empty/error states.
- **[x]** Repeated remote placeholder equipment imagery was replaced with the local generated visual fallback.
- **[~]** Provider photos and names display when the API supplies `photoUrl`, `providerName`, or `providerPhotoUrl`; existing records retain safe initials/ID fallbacks.
- **[~]** Legacy development-only equipment screens and registration helper copy still contain alert-based helper messages; production equipment browsing/listing routes use the new in-app flows.
- **[~]** Final accessibility and small-screen testing still requires emulator/device screenshots and touch-target verification.

## Full item list

## Audit status - 2026-12-16

Checked against repository implementation and evidence using the definitions above. README claims and test-file presence alone are not treated as completion; test scope and execution results are reported separately.

Based on the proposal (Group 12). Statuses below describe evidence in the current repository, not completion claims from the proposal.
AI work is one sub-category (section 3D) inside Module 2, not the centre of the project.

Owners: **[M1]** Pushpakumara | **[M2]** Muthunayaka | **[M3]** Rideemahaliyadda | **[M4]** Alahakoon | **[ALL]** everyone

---

## 0. Decisions to lock

- **PARTIAL** [ALL] Final project name — source code uses WedaLink, but the repository folder is WadaLink and the checklist/proposal still use ServiceLink/WedaLink inconsistently.
- **PARTIAL** [ALL] Product architecture — implemented as a hybrid: customer/provider mobile app plus admin web app; the “web app only” wording is incorrect.
- **MISSING** [ALL] Confirm out of scope: payments, document verification, advanced analytics, push notifications
- **DONE** [ALL] Backend framework: FastAPI
- **MISSING** [ALL] Deployment target (AWS or Railway)
- **MISSING** [ALL] Real weekly timeline and final deadlines (proposal 12 weeks, journal 15 weeks)
- **DONE** [ALL] Job status list and the flow between statuses — request statuses are defined in `backend/app/models/service_request.py`; reservation transitions are defined in `mobile/src/utils/statusFlow.ts`.
- **DONE** [ALL] Final REST API contract — `docs/api-contract.md` and the registered FastAPI OpenAPI schema document the API surface.
- **MISSING** [ALL] Final MySQL schema
- **DONE** [ALL] Language of the platform (English only) — inspected mobile/admin user-facing copy is English.

---

## 1. Project foundation

### Repository
- **PARTIAL** [M2] Branches: `main` and `develop` exist; no `feature/*` or `bugfix/*` branch evidence was found.
- **CANNOT VERIFY** [M2] Protect `main` — requires GitHub repository settings.
- **DONE** [M2] `.gitignore` (env files, model files, node_modules, venv) — ignore rules cover these artifacts.
- **CANNOT VERIFY** [M2] No secrets in Git history — complete history scanning requires repository-wide verification.
- **DONE** [M2] `.env.example` for backend and frontend — examples exist for backend, mobile, and admin.
- **PARTIAL** [M2] Root README (what it is, stack, how to run) - describes stack, media storage, and bootstrap command, but still labels admin as React-only; run instructions are spread across component READMEs.
- **MISSING** [M2] Contributing guide and PR template
- **CANNOT VERIFY** [ALL] Everyone can clone and run the project locally — requires independent team-member verification.

### Project management
- **CANNOT VERIFY** [ALL] Jira board matches the real work (epics, tasks, owners) — external project-management evidence required.
- **CANNOT VERIFY** [ALL] Sprint dates correct — external project-management evidence required.
- **CANNOT VERIFY** [ALL] GitHub Projects board added, or note that Jira replaces it — external project-management evidence required.
- **CANNOT VERIFY** [ALL] Daily merges into `develop` — remote history/process evidence required.
- **CANNOT VERIFY** [ALL] Sprint review and retrospective every sprint — meeting records required.
- **CANNOT VERIFY** [ALL] Weekly meeting notes saved — external records required.
- **CANNOT VERIFY** [ALL] Mentor and supervisor meetings recorded — external records required.

### Shared frontend shell
- **PARTIAL** [ALL] Frontend stack - Expo/React Native mobile, React/Vite AI admin, and PHP operations admin coexist; the original single React/Tailwind web-shell requirement is not met.
- **PARTIAL** [ALL] Routing - mobile navigation and PHP page/sidebar navigation exist; the React admin remains a single App screen and its router file is empty.
- **DONE** [ALL] Layout (header, sidebar, footer) - PHP admin includes shared header/sidebar/topbar/footer; mobile has shared navigation and screen components.
- **DONE** [ALL] Auth guard for protected pages — mobile gates sessions and the admin app validates its JWT session before showing protected pages.
- **DONE** [ALL] Role-based route guard (customer, provider, admin) — mobile gates customer/provider roles; the admin app verifies the current user's admin role and backend endpoints enforce admin authorization.
- **DONE** [ALL] Shared components (button, input, modal, table, toast) — shared mobile UI components and admin styling/components exist.
- **DONE** [ALL] API client with token handling — mobile HTTP/RTK Query clients and admin API service attach bearer tokens.
- **PARTIAL** [ALL] 404 and error pages — mobile error states and admin request errors exist, but a dedicated admin 404 route/page is not evidenced.
- **PARTIAL** [ALL] Final UI follows the Google Stitch designs — mobile uses the design guide/theme and admin has a matching shell; full-screen parity is not verified.

### Shared backend base
- **DONE** [ALL] FastAPI project structure (routers, services, models, schemas)
- **PARTIAL** [ALL] SQLAlchemy/database connection — SQLAlchemy and migrations are implemented, but runtime configuration uses PostgreSQL/Neon while the original checklist says MySQL.
- **DONE** [ALL] Migrations
- **MISSING** [ALL] Standard error response format
- **DONE** [ALL] Request validation with schemas
- **MISSING** [ALL] Logging
- **DONE** [ALL] CORS settings
- **DONE** [ALL] Swagger/OpenAPI docs enabled

---

## 2. Module 1 - Users and service requests [M1]

### Database
- **DONE** `users`
- **DONE** `customers`
- **PARTIAL** `providers` (skills, categories, experience, location, approval status)
- **DONE** `service_requests` (description, location, urgency, category, status)
- **DONE** `service_categories`
- **PARTIAL** Seed the 24 categories and subcategories - `backend/scripts/seed_categories.py` seeds 23 top-level categories; the required 24-category/subcategory hierarchy is not evidenced.
- **DONE** Indexes on search columns

### Backend
- **DONE** Customer registration
- **DONE** Provider registration
- **DONE** Login with JWT
- **DONE** Password hashing
- **DONE** Role-based access control
- **DONE** Token expiry handling
- **DONE** Customer profile CRUD — `/api/v1/users/me` GET/PATCH uses the authenticated customer identity.
- **DONE** Provider profile CRUD — `/api/v1/users/me` and `/api/v1/users/me/provider` GET/PATCH update provider profile fields and preserve approval status.
- **DONE** Provider approval status in the profile
- **DONE** Create service request
- **DONE** List and view own requests — `/api/v1/requests` and `/api/v1/requests/{request_id}` are scoped to the authenticated customer.
- **DONE** Update request status
- **DONE** Cancel a request
- **DONE** Provider job discovery (open requests in the provider's categories) — `/api/v1/providers/jobs` filters open requests by the authenticated provider's service categories.
- **DONE** Customer selects a provider
- **DONE** Job status tracking to completion

### Frontend
- **DONE** Customer registration page — [mobile/src/features/auth/screens/RegisterScreen.tsx](mobile/src/features/auth/screens/RegisterScreen.tsx) is reachable from `AuthNavigator` through `RoleSelection`; `register` dispatches the real `POST /api/v1/auth/register` gateway by default.
- **DONE** Provider registration page — the same reachable `RegisterScreen` accepts the provider role and calls the real auth gateway with `role: 'provider'`.
- **DONE** Login and logout — [mobile/src/features/auth/screens/LoginScreen.tsx](mobile/src/features/auth/screens/LoginScreen.tsx) is registered in `AuthNavigator` and dispatches the real `POST /api/v1/auth/login`; `logout` clears the token and API state in [mobile/src/store/sessionSlice.ts](mobile/src/store/sessionSlice.ts).
- **DONE** Customer profile page — the Profile tab reads and updates `/api/v1/users/me`.
- **DONE** Provider profile page — the Profile tab reads and updates provider details and service categories.
- **DONE** Provider approval status view — Profile displays the approval status returned by the user API.
- **DONE** Service request form (description, location, urgency) — [mobile/src/features/requests/screens/CreateRequestScreen.tsx](mobile/src/features/requests/screens/CreateRequestScreen.tsx) is reachable from `CustomerHomeScreen`/`CustomerTabs` and uses the real request API gateway by default.
- **DONE** My requests list — [mobile/src/features/requests/screens/MyRequestsScreen.tsx](mobile/src/features/requests/screens/MyRequestsScreen.tsx) is registered as the customer Jobs tab and calls `useGetMyRequestsQuery`.
- **DONE** Request detail and status page — the customer Jobs screen opens the shared job-detail screen, where a customer can inspect and cancel an open request.
- **DONE** Provider job discovery page — provider Jobs switches between discovery and the provider's own jobs, using the authenticated provider APIs.
- **DONE** Provider job dashboard (my jobs and status) — provider Home/Jobs show current work and support start/complete actions.
- **DONE** Loading, empty and error states — `CustomerHomeScreen`, `MyRequestsScreen`, `CreateRequestScreen`, and matching screens contain explicit loading, empty, retry, and error UI components.
- **MISSING** Responsive layout

---

## 3. Module 2 - Quotations, ranking and AI [M2]

### 3A. Quotations
- **DONE** `quotations` table
- **DONE** Provider submits a quotation (price, availability, notes)
- **DONE** Block duplicate quotations from the same provider
- **DONE** Customer views quotations for a request
- **DONE** Customer compares quotations — the mobile comparison screen loads all quotations for the authenticated request and presents price, timing, and notes.
- **DONE** Quotation submission form - provider Jobs opens `JobDetailScreen`, whose Prepare quotation action navigates to `QuotationSubmission`; the screen submits through the quotation API.
- **DONE** Quotation comparison view — [mobile/src/features/quotations/screens/QuotationComparisonScreen.tsx](mobile/src/features/quotations/screens/QuotationComparisonScreen.tsx) is registered in `CustomerNavigator` and has loading, empty, error, and selection states.
- **DONE** Notification on a new quotation — the quotation service creates an in-app `quote_received` notification and the customer Updates tab displays it.

### 3B. Provider ranking engine
- **DONE** `provider_scores` table
- **DONE** Rating score
- **DONE** Price score
- **DONE** Experience / jobs completed score
- **DONE** Distance score
- **DONE** Response time score
- **DONE** Normalise all factors to one scale
- **DONE** Weights stored in config and visible — [backend/app/ranking/weights.json](backend/app/ranking/weights.json) is validated by the matching service and shown in the ranking explanation UI.
- **DONE** Weighted total score
- **DONE** Handle missing data (no rating, no price, no location) — matching assigns neutral defaults for absent rating, distance, response time, and price values.
- **DONE** Only approved providers in the matching category — `MatchingService.match` filters approval status, active account, and the request category before scoring.
- **DONE** Matching pipeline (request, category, approved active providers, ranked list) — provider statistics are fetched in grouped queries so query count does not grow per candidate.
- **DONE** Ranking API returns score and per-factor breakdown
- **DONE** Price-only baseline for comparison — matching now returns `priceOnlyProviderIds` alongside the weighted ranking.
- **DONE** Track provider response time — response time is calculated from quotation/request timestamps and persisted on the provider record.
- **DONE** Update ratings and job counts after each job — matching recalculates review averages and completed-job counts from current database records for every match request.

### 3C. Ranking frontend
- **DONE** Ranked provider list — [mobile/src/features/matching/screens/MatchingProvidersScreen.tsx](mobile/src/features/matching/screens/MatchingProvidersScreen.tsx) is reachable from the request flow and calls `useGetMatchesQuery` against the real matching API by default.
- **DONE** Expandable score breakdown — [mobile/src/features/matching/components/ProviderMatchCard.tsx](mobile/src/features/matching/components/ProviderMatchCard.tsx) expands factor score bars and weights.
- **DONE** "Why this provider?" explanation view — the same `ProviderMatchCard` exposes the reachable “Why this provider?” control and explanation.
- **DONE** Select provider button — quotation cards expose selection, and the backend marks the chosen quotation accepted, rejects alternatives, assigns the request, and notifies the provider.
- **PARTIAL** Mobile layout check — the ranking screen uses responsive flex/scroll/list layouts and 48px controls, but a device/emulator screenshot matrix has not been recorded.

### 3D. AI request classification (sub-category)
- **PARTIAL** Cleaned dataset final (`data_clean.csv`) exists, but duplicate/flagged-label resolution is not evidenced
- **MISSING** Human test set and out-of-scope test set final and untouched
- **DONE** Final TF-IDF + Logistic Regression model trained and saved - `ml/models/service-category.joblib` exists and `ClassificationPipeline.model_path` resolves inside the repository (`parents[3]`); `test_model_path_is_inside_repository` passes.
- **DONE** Threshold, margin and similarity checks are configured and applied by the classifier
- **DONE** `other`/unsupported results fall back to User Picks or the service-not-available path
- **DONE** Classifier interface returns category, confidence, layer
- **DONE** Keyword matcher fallback
- **PARTIAL** LLM fallback (JSON prompt, category list from database, validation, timeout, one retry)
- **DONE** Cache and rate limit for LLM calls — [backend/app/services/classification_service.py](backend/app/services/classification_service.py) caches classifications for five minutes and limits each customer to 60 classifications per hour.
- **DONE** Remove phone numbers and addresses before the LLM call
- **DONE** Manual category fallback and explicit unlisted-service path — customers may let AI choose, select an active category, or submit without one for review. Manual-review submissions bypass automatic category assignment and are saved as unmatched requests.
- **DONE** AI result screen with "Not right? Change" button — [mobile/src/features/requests/screens/AIResultScreen.tsx](mobile/src/features/requests/screens/AIResultScreen.tsx) is registered in `CustomerNavigator` and uses classification/category/matching API queries.
- **DONE** Low-confidence screen and "service not available yet" screen — `AIResultScreen` renders both states from the real classification response and provides manual category recovery.
- **DONE** `classification_log` table and logging every request
- **DONE** Staging table `llm_labeled_requests` with approval rules
- **DONE** Admin review page — reviews uncertain model labels and unmatched customer requests; admins can assign an active category or close a request, and the customer is notified. Admin-assigned labels are exported for later manual retraining; registration/review does not retrain the live model.
- **DONE** `category_proposals` table and provider proposal form — [backend/app/models/ai_review.py](backend/app/models/ai_review.py), the registered `/api/v1/admin/ai/category-proposals` routes, and the provider proposal UI in `ProfileScreen` provide the flow.
- **PARTIAL** Manual `retrain.py` with versioning and rollback
- **DONE** Unit tests for the classifier, LLM wrapper and fallbacks — [backend/tests/unit/test_ai_classification.py](backend/tests/unit/test_ai_classification.py), [backend/tests/unit/test_groq_fallback.py](backend/tests/unit/test_groq_fallback.py), and [backend/tests/unit/test_ai_resilience.py](backend/tests/unit/test_ai_resilience.py) cover model, keyword, LLM validation/retry, PII scrubbing, fallback, and resilience behavior.
- **MISSING** Evaluation: accuracy, precision, recall, F1, confusion matrix on the human test set — the evaluator exists, but `ml/data/evaluation/human_test_template.csv` still has no labelled examples.
- **MISSING** Evaluation: model vs LLM vs keyword vs combined, layer percentages, out-of-scope accuracy
- **PARTIAL** Marketplace keeps working when the AI layer is down

---

## 4. Module 3 - Equipment rental [M3]

### Database
- **DONE** `equipment`
- **DONE** `equipment_reservations`
- **DONE** Status field — equipment and reservations have explicit lifecycle status enums, including available, reserved, in-rent, return-pending, returned, and cancelled.

### Backend
- **DONE** Add equipment — listing details (image, delivery fee/radius, tags, pickup and return locations) persist; public browsing hides listings until their provider is approved and active.
- **DONE** Edit and delete equipment
- **DONE** List and search equipment (name, description, category, tags, availability, and price; public results require an approved active provider)
- **DONE** Reserve equipment with dates
- **DONE** Date conflict and double-booking check
- **DONE** Database transaction for every status change — reservation creation and lifecycle changes lock the equipment row and commit state plus notifications together.
- **DONE** Available to Reserved - creation stores a pending hold; owner acceptance transitions it to reserved. Pending holds participate in overlap checks for 24 hours (`reservation_service.py`).
- **DONE** Reserved to Returned — reservation transitions are constrained to the documented lifecycle; cancellation is limited to pending/reserved bookings.
- **DONE** Block invalid status changes — out-of-order transitions are rejected with a conflict response.
- **DONE** Rental history per provider — `/api/v1/reservations/fleet` returns reservations for the authenticated provider's equipment.
- **DONE** Link a reservation to a service job - `ReservationCreate`, `ReservationService.create_reservation`, `ReservationResponse`, `JobDetailScreen.tsx`, and `EquipmentFlowScreens.tsx` support linking rentals to active customer jobs; `test_release_flows.py` verifies ownership and active-job checks.
- **DONE** Late-return rule (notification or penalty, decide) - decided as daily non-financial overdue reminders (no automatic penalty); `backend/app/scripts/notify_overdue.py`, `ReservationResponse.overdue`, `ReservationsScreen.tsx`, and Compose `overdue` service implement and unit-test daily notifications (deployment scheduling remains).
- **DONE** Notification on reservation and return — renters and providers are notified on booking; renters receive lifecycle updates.

### Frontend
- **DONE** Equipment listing form — provider fleet links to a create/edit form using the HTTP API and captures listing images, tags, delivery terms, and pickup/return locations.
- **DONE** My equipment page — the provider Equipment tab loads and searches the owner's fleet.
- **DONE** Browse and search page — the customer equipment catalog searches listing names, categories, descriptions, and tags, and displays delivery and pickup/return terms.
- **DONE** Equipment detail page — details and current status are displayed before booking.
- **DONE** Reservation form — customers select dates and submit a reservation through the API.
- **DONE** My reservations with status — customer reservations and provider fleet reservations show lifecycle states.
- **DONE** Return confirmation — providers explicitly confirm inspected returns before the equipment becomes available.
- **DONE** Rental history view — the reservations screen separates active reservations from returned/cancelled history.
- **DONE** Loading, empty and error states — these screens use shared remote loading/error/empty UI.

### Tests
- **DONE** Status lifecycle unit tests — tests cover reserved → in-rent → return-pending → returned and owner authorization.
- **PARTIAL** Concurrent reservation attempt on the same equipment — PostgreSQL equipment-row locks serialize writes, but a simultaneous multi-connection PostgreSQL test is still needed.
- **DONE** Availability accuracy check — overlapping ranges are rejected, adjacent date ranges are allowed, and invalid ranges return a validation error.
- **PARTIAL** End-to-end rental test - `test_mobile_rental_flow.py` exercises HTTP booking/approval/return/cancellation contracts with SQLite; no device/browser journey is evidenced.

---

## 5. Module 4 - Chat, notifications, reviews and admin [M4]

### Database
- **DONE** `messages`
- **DONE** `notifications`
- **DONE** `reviews`
- **DONE** `admin_logs`

### Job-scoped chat
- **DONE** Chat opens only after a provider is selected — `/api/v1/chat/{request_id}` rejects unassigned jobs.
- **DONE** Only the customer and the selected provider can access it — chat routes enforce both participant identities.
- **DONE** Send and fetch message APIs
- **DONE** Real-time delivery (WebSocket or polling)
- **DONE** Hide personal contact details — chat responses expose message/request/user IDs and text only; phone/email fields are not serialized.
- **DONE** Chat UI — the registered job conversation screen fetches and sends messages and refreshes by polling.
- **DONE** Access control tests — `test_release_flows.py` (`test_customer_provider_journey_and_outsider_access`) tests unassigned 403 rejection, participant access, outsider 403 rejection on GET/POST, and blank message 422 rejection.

### Notifications
- **PARTIAL** Notification engine with event hooks — in-app hooks, chat notifications, and transactional outbox (`NotificationDelivery`) exist; live external transport runs and some status hooks remain pending.
- **DONE** In-app: new quotation — quotation submission creates a customer notification.
- **DONE** In-app: provider selected — selecting a quotation notifies the selected provider.
- **PARTIAL** In-app: job status change — job start, completion, request cancellation, and chat message delivery create notifications; event coverage is not complete for all status transitions.
- **DONE** In-app: equipment reservation - `reservation_service.py` creates booking/lifecycle notifications; regression assertions cover participant notifications.
- **PARTIAL** Email (SMTP) for the same events — implemented via opt-in Resend HTTP API (`email.py`, `delivery_service.py`, `deliver_notifications.py`) rather than SMTP; unit-tested with mocked transport, live credentials/delivery unverified.
- **MISSING** SMTP account and credentials in `.env` — `.env.example` documents Resend (`RESEND_API_KEY`, `EMAIL_FROM`), but live email account credentials are not configured.
- **PARTIAL** Email templates — `email.py` uses a single generic privacy-preserving notification text; per-event formatted templates do not exist.
- **DONE** Notification center with unread count — the registered screen lists notifications, opens related job/quotation/chat/rental screens, and computes unread count from loaded records.
- **DONE** Mark as read — `POST /api/v1/notifications/{notification_id}/read` is scoped to the authenticated notification owner.
- **DONE** App keeps working if SMTP fails — marketplace requests perform no network I/O; `delivery_service.py` queues and retries failed deliveries with backoff (`test_email_failure_is_retried_without_losing_in_app_notification`) without losing in-app notifications.

### Ratings and reviews
- **DONE** Customer reviews provider after completion — `POST /api/v1/reviews/request/{request_id}` resolves the provider target for a customer.
- **DONE** Provider reviews customer after completion — the same endpoint resolves the customer target for the selected provider.
- **DONE** One review per job per side — the unique `(request_id, reviewer_id)` constraint and route-level duplicate check enforce one review per participant.
- **DONE** Review APIs
- **DONE** Review form and review list — the registered screen lists reviews and supports submitting one after job completion.
- **DONE** Average rating feeds into ranking

### Admin
- **DONE** Approve or reject provider registration
- **DONE** Moderate service and equipment listings - protected admin service-request decisions, category reassignment, and equipment action routes call implemented services with audit logging.
- **DONE** Activity stats (active jobs, pending approvals) — `GET /api/v1/admin/dashboard` returns protected dashboard metrics.
- **DONE** Admin dashboard — `/api/v1/admin/dashboard` is registered and admin-role protected.
- **DONE** Provider approval queue — the admin UI connects to the protected `GET/POST /api/v1/admin/providers/pending` and `/api/v1/admin/providers/{id}/{decision}` endpoints.
- **PARTIAL** Listing moderation page - PHP service-listings/equipment-rentals pages, `api/actions.php`, and `admin/assets/js/admin.js` wire CSRF-protected moderation actions and persisted state refresh; `admin` lint passes, while browser execution (`test_browser_admin.py`) remains skipped/unverified.
- **DONE** Log admin actions
- **DONE** Seed the first admin account — `backend/app/scripts/bootstrap_admin.py` creates an active admin from required environment variables without promoting an existing non-admin user.

---

## 6. Integration

- **PARTIAL** [ALL] Frontend, backend and database connected — mobile/admin clients call the FastAPI API; runtime uses PostgreSQL/Neon, not the proposal's MySQL.
- **PARTIAL** [ALL] Customer flow works: request, category, providers, quotations, select, chat, complete, review — the individual API/UI paths are present, but no end-to-end journey evidence was found and customer completion is provider-driven.
- **PARTIAL** [ALL] Provider flow works: register, approval, find jobs, quote, chat, complete, review — these paths are represented in code, but no end-to-end journey evidence was found.
- **DONE** [ALL] Equipment rental linked to a job - `ReservationCreate`, `ReservationService.create_reservation`, `ReservationResponse`, `JobDetailScreen.tsx`, `EquipmentFlowScreens.tsx`, and `test_release_flows.py` implement and test optional `related_request_id` job linkage; device UI journey remains pending.
- **DONE** [ALL] Reviews update ranking scores — matching reads current review data when calculating provider ratings.
- **PARTIAL** [ALL] Notifications fire from every module — quotation, selection, job status, chat message, overdue reminder, and equipment reservation lifecycle events are wired with an opt-in Resend/Expo delivery outbox; live external email/push credentials and complete status coverage remain pending.
- **PARTIAL** [ALL] Admin approval gates provider activity — matching and quotation submission require approved providers; broader provider endpoints need a complete gate audit.
- **PARTIAL** [ALL] Feature-complete integration — substantial module paths are connected, but end-to-end tests, email/push, and other listed gaps remain.
- **PARTIAL** [ALL] Whole app works when the LLM is unavailable — classification has model/keyword/manual fallback and request creation survives classification failure; a whole-app outage test is absent.
- **DONE** [ALL] Shared seed script with demo data - `backend/seed.py` creates users, providers, categories, requests, equipment, reviews, and logs using get-or-create helpers; not executed in this audit.

---

## 7. Non-functional requirements

- **MISSING** [ALL] Performance: classification under 3 s, ranking under 2 s, rental under 2 s
- **PARTIAL** [ALL] Usability: simple flows for non-technical users, services and rental clearly separate - dedicated navigation and guided forms exist; no user study establishes usability.
- **PARTIAL** [ALL] Reliability: core features work without the AI layer - `test_ai_journey.py` covers request/manual-category recovery during simulated AI failure; whole-product outage behavior is unverified.
- **DONE** [ALL] Maintainability: AI layer separate from business logic
- **MISSING** [ALL] Scalability: schema and API support growth
- **MISSING** [ALL] Availability: no crash under normal use
- **MISSING** [ALL] Accessibility check (labels, contrast, keyboard)
- **PARTIAL** [ALL] Responsive on desktop and mobile browsers

---

## 8. Security and privacy

- **DONE** [ALL] Passwords hashed, never logged
- **MISSING** [ALL] Secrets only in environment variables
- **PARTIAL** [ALL] RBAC on every protected endpoint — authenticated role/ownership guards exist across the main routes; a complete endpoint-by-endpoint authorization test is absent.
- **PARTIAL** [ALL] Input validation on every field — Pydantic request schemas validate many API inputs, but universal validation coverage is not demonstrated.
- **PARTIAL** [ALL] SQL injection and XSS protection — ORM queries and React text rendering are used; no dedicated injection/XSS verification is recorded.
- **PARTIAL** [ALL] CSRF check — PHP admin implements `csrfToken()` / `requireCsrf()` (`X-CSRF-TOKEN` / `csrf_token`) on state-changing POST actions and logout; FastAPI uses bearer tokens. Playwright browser CSRF test (`test_browser_admin.py`) exists but is skipped locally.
- **DONE** [ALL] CORS limited to the frontend
- **DONE** [ALL] Rate limiting on login and request endpoints — `WindowLimiter` middleware (`backend/app/core/rate_limit.py`) enforces 20/min/IP on login/admin-login/register POSTs and 30/min/IP on request POSTs (`429` + `Retry-After`), tested in `test_release_flows.py`; single-process memory store requires a shared limiter before horizontal scaling.
- **MISSING** [ALL] HTTPS in production
- **MISSING** [ALL] No personal data in logs
- **PARTIAL** [ALL] Contact details hidden between users - chat payloads omit profile contacts and reservation responses redact `owner_phone` / `renter_phone` to `None` (`test_release_flows.py` verifies); a full endpoint-by-endpoint privacy audit remains pending.
- **PARTIAL** [ALL] Account deletion and data export, or a note that it is out of scope - authenticated `DELETE /users/me` verifies password, blocks active obligations, and anonymizes account data; export and full retention verification are missing.
- **MISSING** [ALL] AI ethics notes (fair ranking, explainability, human review)
- **MISSING** [ALL] Terms and consent text

---

## 9. Testing

### Unit tests
- **PARTIAL** [M1] Auth, profile and request tests — auth, request, provider job, and dashboard tests exist; profile CRUD coverage is incomplete.
- **PARTIAL** [M2] Ranking, quotation and classifier tests
- **PARTIAL** [M3] Equipment tests
- **PARTIAL** [M4] Chat, notification, review and admin tests - admin API workflow, review eligibility/duplicates, lifecycle/chat/ownership notifications, chat access control, and mocked Resend/Expo transport tests exist; browser admin tests (`test_browser_admin.py`) are skipped locally and not all notification routes are covered.
- **PARTIAL** [ALL] API tests (PyTest and Postman collection)
- **MISSING** [ALL] Frontend component tests

### Integration tests
- **DONE** [ALL] Classification to ranking - `test_ai_journey.py` exercises authenticated request creation, classification, manual correction, and matching with SQLite and external LLM calls disabled.
- **MISSING** [ALL] Ranking to frontend
- **MISSING** [ALL] Rental module to provider profile
- **PARTIAL** [ALL] Database CRUD and transactions - SQLite tests cover CRUD and lifecycle changes; PostgreSQL transaction/concurrency behavior is unverified.
- **DONE** [ALL] Auth middleware - `tests/m1/test_auth.py` covers missing/invalid/expired tokens, suspended users, and role rejection through HTTP.

### System tests
- **PARTIAL** [ALL] Customer journey - request/classification/matching and rental API journeys exist; full UI request-to-review journey is unverified.
- **PARTIAL** [ALL] Provider journey - discovery, quotation/appointment, job status, and rental lifecycle API coverage exists; no complete device journey is evidenced.
- **PARTIAL** [ALL] Admin journey - `test_admin_panel_api.py` exercises login, dashboard, approvals, moderation, investigation, and exports through HTTP; PHP/React browser journeys are unverified.
- **MISSING** [ALL] Desktop, tablet and mobile
- **MISSING** [ALL] Browser check (Chrome, Firefox, Edge)
- **PARTIAL** [ALL] Final regression test - current backend run passes 130 with 4 skipped (3 opt-in browser cases and 1 opt-in PostgreSQL contention case); admin lint/build and PHP syntax pass; mobile typecheck passes and lint passes with 16 warnings (0 errors). Live PostgreSQL, browser, and device E2E runs remain outstanding.

### Performance and security tests
- **MISSING** [ALL] Response time targets
- **MISSING** [ALL] 50 concurrent users (JMeter or k6)
- **MISSING** [ALL] Database queries under 500 ms
- **MISSING** [ALL] Seed large data and test (or state the tested size)
- **MISSING** [ALL] OWASP ZAP scan
- **PARTIAL** [ALL] Malformed input and access control tests - auth/request, scope, media, tracking, chat, notification ownership, and rental tests cover invalid payloads/unauthorized actors; not all endpoints have negative coverage.
- **DONE** [ALL] Rate-limit test — `test_rate_limit_expiry_and_http_enforcement` in `backend/tests/unit/test_release_flows.py` verifies `WindowLimiter` expiry and HTTP 429 + `Retry-After` enforcement on `/api/v1/auth/login`.

### Evaluation
- **PARTIAL** [M2] Classification evaluation (see 3D) - source-holdout/synthetic reports exist under `ml/reports`; the human evaluation CSV remains header-only.
- **PARTIAL** [M2] Ranking evaluation: NDCG@5, NDCG@10, MRR, diversity - `ml/reports/ranking_smoke.json` has two authored synthetic scenarios; independent judgments are absent.
- **MISSING** [M2] Weighted ranking beats price-only sorting
- **PARTIAL** [M3] Rental evaluation: availability accuracy, checkout time, return handling - API tests cover availability and returns; timed checkout and production concurrency evaluation are absent.
- **PARTIAL** [ALL] Save all evidence (logs, screenshots, reports) - ML reports and dated audit results are retained; complete browser/device/performance evidence is absent.

### User acceptance
- **MISSING** [ALL] Alpha test by the team
- **MISSING** [ALL] Beta test with 10-15 users for 2 weeks
- **MISSING** [ALL] Survey with 30+ users
- **MISSING** [ALL] Satisfaction above 4.0 out of 5.0
- **MISSING** [ALL] Fix the issues found and record them

---

## 10. CI/CD and deployment

- **PARTIAL** [ALL] GitHub Actions: lint, tests, build — `.github/workflows/ci.yml` defines PostgreSQL migration/pytest and admin/mobile lint, typecheck, build, and `php -l` jobs; remote CI execution and branch-protection status are not yet verified.
- **MISSING** [ALL] Tests must pass before merge
- **DONE** [ALL] Dockerfiles (optional) — `backend/Dockerfile`, `admin/Dockerfile`, `admin/Dockerfile.php`, `docker-compose.yml`, and root `.env.example` exist (`docker compose config --quiet` passes; container runtime build/start unverified locally).
- **MISSING** [ALL] Production database
- **MISSING** [ALL] Production environment variables and secrets
- **MISSING** [ALL] Deploy backend
- **MISSING** [ALL] Deploy frontend
- **MISSING** [ALL] Deploy model files (not in Git)
- **MISSING** [ALL] LLM key and SMTP configured in production
- **MISSING** [ALL] HTTPS
- **MISSING** [ALL] Production smoke test
- **MISSING** [ALL] Basic monitoring and error logs
- **MISSING** [ALL] Database backup before the demo
- **MISSING** [ALL] Backup demo plan (local copy and recorded video)

---

## 11. Documentation and final deliverables

- **MISSING** [ALL] Software Requirements Specification
- **MISSING** [ALL] System architecture diagram
- **MISSING** [ALL] ER diagram
- **MISSING** [ALL] Use case diagram
- **MISSING** [M2] Sequence diagrams (classification and ranking)
- **DONE** [ALL] API documentation (Swagger)
- **MISSING** [ALL] User manual and admin manual
- **PARTIAL** [ALL] Setup and run guide - mobile, PHP admin, and ML READMEs plus root bootstrap/media instructions exist; a consistent full setup guide for both admin clients is missing.
- **PARTIAL** [ALL] Test report with evidence - this report records current validation and ML reports provide evaluation artifacts; full system/acceptance/performance evidence is missing.
- **MISSING** [ALL] Final report
- **MISSING** [ALL] Presentation slides
- **MISSING** [ALL] Demo script and scenarios
- **MISSING** [ALL] Viva preparation (each member explains their own module)
- **MISSING** [ALL] Individual contribution logs
- **MISSING** [ALL] Commit history shows each member's work
- **MISSING** [ALL] Generative AI use disclosure
- **MISSING** [ALL] References updated

---

## 12. Journal and approvals

- **MISSING** [M2] Journal Weeks 9 to 15 filled in weekly
- **MISSING** [M2] Earlier entries match final decisions
- **MISSING** [M2] Student and mentor signatures and dates every week
- **MISSING** [M2] Journal shown to mentor and supervisor every 3 weeks
- **MISSING** [M2] Mentor and supervisor approval sections completed
- **MISSING** [ALL] Milestones tracked: foundation, core marketplace, non-AI system, intelligent matching, feature complete, tested and deployed, final evaluation ready
- **MISSING** [ALL] Risks reviewed (scope creep, LLM downtime, free-tier limits, lost time)

---

## 13. Proposal fixes

- **MISSING** AI wording: change "Gemini Flash classifier" to "own model with LLM fallback" (sections 3, 4, 5, 7, 12)
- **MISSING** Remove "mobile app" wording (sections 5.7 and 6)
- **MISSING** Section 14: remove React Native app, push notifications, sandbox payments, maps matching and dispute management
- **MISSING** Section 10: remove payment, cart, checkout and penalty wording (or add them to scope)
- **MISSING** Section 10: replace PostgreSQL, Node/Mocha and Django test tools with MySQL, PyTest and FastAPI tools
- **MISSING** Section 10.2.1.1: fix the "500+ test requests" figure
- **MISSING** Make deployment consistent (AWS or Railway)
- **MISSING** Use one project name
- **MISSING** Update module owner responsibilities if they changed

## Evidence notes for DONE and PARTIAL items

- Backend base: [backend/app/main.py](backend/app/main.py) registers `api_v1_router`, attaches `protect_requests` request-protection/rate-limit middleware, and creates the FastAPI app; [backend/app/api/v1/__init__.py](backend/app/api/v1/__init__.py) registers the implemented routers.
- Authentication & request protection: [backend/app/routes/auth_routes.py](backend/app/routes/auth_routes.py) implements `register`, `login`, and `get_me`; [backend/app/core/dependencies.py](backend/app/core/dependencies.py) implements `get_current_user` and `require_role`; [backend/app/core/rate_limit.py](backend/app/core/rate_limit.py) implements `WindowLimiter` throttling and security response headers.
- Equipment/rental: [backend/app/api/v1/equipment.py](backend/app/api/v1/equipment.py) and [backend/app/api/v1/reservations.py](backend/app/api/v1/reservations.py) expose routes; [backend/app/services/reservation_service.py](backend/app/services/reservation_service.py) implements row locking, conflict checks, 24h pending-hold expiry rechecks, optional `related_request_id` linkage, phone redaction (`owner_phone=None`, `renter_phone=None`), `overdue` status calculation, lifecycle transitions, equipment-state reconciliation, and notifications; [backend/app/scripts/notify_overdue.py](backend/app/scripts/notify_overdue.py) emits daily non-financial overdue reminders. Focused coverage is in [backend/tests/unit/test_equipment_and_reservations.py](backend/tests/unit/test_equipment_and_reservations.py) and [backend/tests/unit/test_release_flows.py](backend/tests/unit/test_release_flows.py).
- AI: [backend/app/ai/pipeline.py](backend/app/ai/pipeline.py) resolves `ml/models/service-category.joblib` inside the repository (`parents[3]`), applies confidence/margin/similarity gates, and restricts LLM selections to active category names above the configured confidence. [backend/app/ai/scope.py](backend/app/ai/scope.py) rejects non-marketplace intents before model/LLM calls. [backend/app/schemas/classification.py](backend/app/schemas/classification.py) exposes `layer`.
- AI resilience: [backend/app/services/classification_service.py](backend/app/services/classification_service.py) performs five-minute result caching, a 60-per-customer hourly limit, and logs fallback outcomes; [backend/app/ai/groq_classifier.py](backend/app/ai/groq_classifier.py) performs PII scrubbing, JSON validation, timeout handling, and one retry.
- AI evaluation evidence: `ml/src/evaluate.py` source-holdout evaluation ([ml/reports/leave_one_source_out.csv](ml/reports/leave_one_source_out.csv): Claude 0.7624, Gemini 0.8141, GPT 0.8588) and `ml/src/compare_baselines.py` (word TF-IDF + LogisticRegression 0.8615, word TF-IDF + LinearSVC 0.9060, char TF-IDF + LogisticRegression 0.8496, char TF-IDF + LinearSVC 0.9043) are retained. Authored synthetic regression fixtures in [ml/data/evaluation/synthetic/manifest.json](ml/data/evaluation/synthetic/manifest.json) and [ml/reports/release-2026-12-16/metrics.json](ml/reports/release-2026-12-16/metrics.json) (`llm_enabled: false`, 12 in-scope and 12 out-of-scope examples) record model/keyword/combined in-scope accuracy 1.0 and out-of-scope false acceptance 0.6667 / 0.5 / 0.0 respectively (`independent_human_labels_verified: false`). [ml/reports/ranking_smoke.json](ml/reports/ranking_smoke.json) records that weighted and price-only ranking tied on both synthetic scenarios. These are regression checks only, not independent human evaluation.
- Matching & quotations: [backend/app/services/matching_service.py](backend/app/services/matching_service.py) implements `MatchingService.match`; [backend/app/api/v1/matching.py](backend/app/api/v1/matching.py) exposes matching routes; [backend/app/services/quotation_service.py](backend/app/services/quotation_service.py) and [backend/app/schemas/quotation.py](backend/app/schemas/quotation.py) enforce active/approved provider selection and expose `providerName` and `lineItems`.
- Notifications, chat & delivery: [backend/app/api/v1/chat.py](backend/app/api/v1/chat.py) rejects blank messages and creates `message_received` notifications for the other job participant; [backend/app/api/v1/notifications.py](backend/app/api/v1/notifications.py) exposes `requestId`, `preferences`, and `devices` endpoints; [backend/app/services/delivery_service.py](backend/app/services/delivery_service.py), [backend/app/integrations/email.py](backend/app/integrations/email.py), [backend/app/integrations/push.py](backend/app/integrations/push.py), and [backend/app/scripts/deliver_notifications.py](backend/app/scripts/deliver_notifications.py) implement the transactional outbox for opt-in Resend email and Expo push delivery.
- Frontend & admin: [mobile/src/navigation/RootNavigator.tsx](mobile/src/navigation/RootNavigator.tsx) routes customer/provider states; [mobile/src/config/env.ts](mobile/src/config/env.ts) selects HTTP unless `EXPO_PUBLIC_USE_MOCK=true`; [admin/src/App.tsx](admin/src/App.tsx) authenticates admin users and supports AI/provider review; [admin/includes/config.php](admin/includes/config.php), [admin/api/actions.php](admin/api/actions.php), and [admin/assets/js/admin.js](admin/assets/js/admin.js) implement session hardening, CSRF validation, and persisted moderation refresh.
- Initial admin setup: [backend/app/scripts/bootstrap_admin.py](backend/app/scripts/bootstrap_admin.py) creates the first active admin from environment variables; [backend/tests/unit/test_admin_bootstrap.py](backend/tests/unit/test_admin_bootstrap.py) verifies hashing, role protection, and idempotence; [backend/tests/m4/test_admin_access.py](backend/tests/m4/test_admin_access.py) verifies protected admin login and provider approval.
- Auth/landing UI: [mobile/src/navigation/AuthNavigator.tsx](mobile/src/navigation/AuthNavigator.tsx) reaches `Landing`, `Login`, `RoleSelection`, and `Register`; [mobile/src/features/auth/screens/LandingScreen.tsx](mobile/src/features/auth/screens/LandingScreen.tsx) provides the landing UI. Auth uses the real API by default because `EXPO_PUBLIC_USE_MOCK` must explicitly equal `true` to select mock mode.
- Mobile integration: `RootNavigator.tsx`, `CustomerTabs.tsx`, and `ProviderTabs.tsx` reach jobs, equipment, chat, notifications, quotation, and review screens. `JobDetailScreen.tsx` links to quotation submission and job-linked equipment booking; `NotificationCenterScreen.tsx` routes notifications by `requestId`; `ProfileScreen.tsx` exposes `NotificationPreferences` and push registration.
- Test & CI/Docker evidence: `backend/tests/unit/test_mobile_rental_flow.py`, `test_quotations.py`, `test_job_tracking.py`, `test_media.py`, `test_reviews.py`, `test_admin_panel_api.py`, `test_release_flows.py`, `test_delivery_transports.py`, and `backend/tests/m1/test_provider_scope_changes.py` run and pass in the default pytest suite; opt-in fixtures `test_browser_admin.py` and `test_postgres_concurrency.py` are present and skipped until `RUN_BROWSER_TESTS=1` (with Playwright) and `TEST_POSTGRES_URL` are supplied. [.github/workflows/ci.yml](.github/workflows/ci.yml) and [docker-compose.yml](docker-compose.yml) define CI and local multi-service container orchestration.
- Database: models are under [backend/app/models/](backend/app/models/) and migrations under [backend/alembic/versions/](backend/alembic/versions/) (head `j401fg23hi45`). Runtime configuration in [backend/app/core/config.py](backend/app/core/config.py) and [docker-compose.yml](docker-compose.yml) uses PostgreSQL/Neon, which differs from the original MySQL proposal.

## Remaining gaps

1. **Functional & concurrency verification:** run `test_browser_admin.py` (`RUN_BROWSER_TESTS=1` with Playwright Chromium/Firefox), `test_postgres_concurrency.py` (`TEST_POSTGRES_URL` on PostgreSQL), and complete end-to-end customer/provider journeys on devices/emulators.
2. **External integrations & credentials:** configure verified `RESEND_API_KEY` / `EMAIL_FROM` and Expo/EAS credentials; test live email/push receipt delivery; obtain vendor/API details for lockbox integration or confirm removal from release scope; verify native maps/GPS and durable media backups; clarify payment scope (not implemented).
3. **Security & privacy follow-up:** run a full endpoint-by-endpoint privacy/RBAC/upload audit, verify PHP CSRF and moderation flows in browser tests, perform OWASP ZAP/load testing, and replace the process-local `WindowLimiter` with a shared store before horizontal API scaling.
4. **AI evaluation:** collect independent human-labelled in-scope and out-of-scope test sets and independent ranking relevance judgments (synthetic scenarios currently tie between weighted and price-only ranking).
5. **CI/CD & deployment execution:** build and start the `docker-compose.yml` stack, verify remote GitHub Actions runs and branch protection, provision production PostgreSQL/TLS/domain/secrets, schedule `notify_overdue.py`, and set up monitoring, smoke tests, and backups.
6. **Documentation & academic deliverables:** reconcile naming (`WadaLink` vs `WedaLink` vs `ServiceLink`), architecture/PostgreSQL/23-category decisions in the proposal, complete architecture/ER/use-case/sequence diagrams, user/admin manuals, full setup guide, frontend component tests, acceptance studies, and signed weekly journal/approvals.

## Code/checklist or proposal disagreements

- `WadaLink`, `WedaLink`, and `ServiceLink` names remain inconsistent across repo/docs/code.
- Web-only and single-admin-stack descriptions in the proposal are superseded by confirmed team choice: Expo mobile, PHP operations admin, and React AI admin coexist.
- Runtime/migrations use PostgreSQL (confirmed in `docs/work-checkpoint.md`); the original MySQL wording in the proposal needs an update.
- Email and push use Resend and Expo (`j401fg23hi45` transactional outbox) rather than SMTP; lockbox hardware/API details remain unsupplied.
- `mobile/.env.example` selects HTTP with `EXPO_PUBLIC_USE_MOCK=false`; runtime `.env` values may override it.
- Category seeding provides 23 top-level categories (confirmed for this release), not 24 categories plus subcategories.
- Proposal instructions to remove mobile/maps conflict with implemented features; proposal-fix items remain open until the proposal is formally edited.

## Current test run results - 2026-12-16 (commit `19b4d83`)

| Target | Command | Result | Evidence / limitation |
|---|---|---|---|
| Backend suite | From `backend`: `../ml/.venv/Scripts/python.exe -m pytest -q -p no:cacheprovider` | **PASS: 130 passed, 4 skipped, 1 warning (31.51s)** | 3 opt-in Playwright browser tests (`test_browser_admin.py`) and 1 opt-in PostgreSQL contention test (`test_postgres_concurrency.py`) skipped without `RUN_BROWSER_TESTS=1` / `TEST_POSTGRES_URL`. SQLite tests only. |
| React admin lint | From `admin`: `npm run lint` | **PASS** | ESLint exited 0 (`setupEquipmentFilters` / duplicate-declaration issue resolved). |
| React admin build | From `admin`: `npm run build` | **PASS** | `tsc -b && vite build` transformed 18 modules in 976ms; does not build PHP client. |
| PHP syntax | `C:\xampp\php\php.exe -l` on PHP files under `admin` | **PASS** | All 14 PHP application files (plus `admin/Dockerfile.php`) passed syntax checks; runtime browser/API execution skipped. |
| Mobile typecheck | From `mobile`: `npm run typecheck` | **PASS** | `tsc --noEmit` exited 0. |
| Mobile lint | From `mobile`: `npm run lint` | **PASS with 16 warnings (0 errors)** | Unused symbols, hook dependencies, `axios` named-export notices, and `react-hooks/incompatible-library` warnings remain. |
| Migration source graph | `.\ml\.venv\Scripts\python.exe -m alembic -c backend/alembic.ini heads` | **PASS** | Single source head `j401fg23hi45`; live database revision not queried. |
| Docker Compose config | `docker compose config --quiet` (with validation-only `POSTGRES_PASSWORD` & `JWT_SECRET_KEY`) | **PASS** | Syntax/interpolation valid; container build/runtime start not executed. |
| Audit & whitespace | `git diff --check`; Python count of sections 0-13 | **PASS** | 307 checklist items; section and overall totals reconciled (61.7%); no whitespace errors. |

No production database writes, live Alembic upgrades, seed runs, live Resend/Expo/Groq calls, Docker container startups, or browser/device UI sessions were executed during this refresh.

## Historical baseline test run results before fixes - 2026-12-16 (`c8725be`)

| Target | Command | Result | Evidence / limitation |
|---|---|---|---|
| Backend suite | From `backend`: `../ml/.venv/Scripts/python.exe -m pytest -q -p no:cacheprovider` | **FAIL: 122 passed, 1 failed, 8 warnings** | `test_ai_completion.py::test_model_path_is_inside_repository`; path resolved outside repository. |
| React admin build | From `admin`: `npm run build` | PASS | TypeScript and Vite build succeeded; does not build the PHP operations client. |
| Admin lint | From `admin`: `npm run lint` | **FAIL: 1 parsing error** | Duplicate `setupEquipmentFilters` at `admin/assets/js/admin.js:663`. |
| PHP syntax | `C:/xampp/php/php.exe -l` on all application PHP files | PASS | Syntax only; no authenticated browser workflow or API connectivity test. |
| Mobile typecheck | From `mobile`: `npm run typecheck` | PASS | TypeScript exited successfully. |
| Mobile lint | From `mobile`: `npm run lint` | PASS with 17 warnings | No errors. |
| Migration source graph | `./ml/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini heads` | PASS | Single source head `i390ef12gh34`; live database state not checked. |

## Historical test run results - 2026-11-29

| Target | Command | Result | Passed | Failed | Notes |
|---|---|---|---:|---:|---|
| Backend full suite | `cd backend; ..\\ml\\.venv\\Scripts\\python.exe -m pytest -q -p no:cacheprovider` | PASS | 107 | 0 | One existing Starlette/httpx deprecation warning. |
| Admin build | `cd admin; npm run build` | PASS | N/A | 0 | TypeScript project build and Vite production build succeeded. |
| Admin lint | `cd admin; npm run lint` | PASS | N/A | 0 | ESLint succeeded. |
| Admin browser smoke | Opened local Vite preview | PASS | N/A | 0 | Sign-in screen rendered with labeled email/password fields and themed controls; backend sign-in was not exercised in browser. |
| Mobile typecheck | `cd mobile; npm run typecheck` | PASS | N/A | 0 | `tsc --noEmit` exited 0. |
| Mobile lint | `cd mobile; npm run lint` | PASS with warnings | N/A | 0 | 21 pre-existing warnings; no errors. |
| Patch whitespace | `git diff --check` | PASS | N/A | 0 | No whitespace errors. |

PostgreSQL concurrency, browser/device journeys, and frontend component tests were not run; the SQLite unit tests do not establish simultaneous production-database behavior.

## CANNOT VERIFY items

Live deployment, production database, branch protection, Jira/GitHub boards, sprint and meeting records, signed journal/approvals, real-user studies, surveys, browser/device matrix, performance/concurrency/ZAP scans, production smoke/backup/monitoring, and viva/contribution claims cannot be verified from this repository. Only checklist entries explicitly labeled CANNOT VERIFY count in that column. MISSING for other external deliverables means no repository evidence, not proof the work has not happened; external evidence is required.

## Post-audit database remediation

Historical note from the 2026-11-22 audit: the legacy MySQL `database/schema.sql` was removed. The initial Alembic migration was converted to PostgreSQL-native types, and `alembic upgrade head` was applied successfully to the configured Neon database; `alembic current` verified revision `6f7a8b9c0123`. These remote database operations were not repeated during this refresh.

The equipment reservation renter relationship was subsequently corrected: `renter_provider_id` was migrated to `renter_customer_id`, with a foreign key to `customers.customer_id`. Reservation creation and `/my` now use the authenticated customer identity, and reservation status updates require the authenticated provider to own the equipment. At that historical checkpoint, Alembic reported `7g8h9i0j1k2l` and the audit recorded a live Neon foreign-key inspection. Subsequent migrations added service appointments, admin moderation fields (`i390ef12gh34`), and notification delivery/preferences/devices (`j401fg23hi45`). Current source head is `j401fg23hi45`; live DB revision was not rechecked on 2026-12-16.
