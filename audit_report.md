# Implementation checkpoint - 2026-12-16

**Priority 2 user-flow implementation updated; functional testing deferred at the user's request.** See [work-checkpoint.md](docs/work-checkpoint.md) for the current priority-by-priority status, configuration and resume commands.

- Priority 1 is complete: classifier model path corrected; duplicate admin functions removed.
- Previous checkpoint validation (before the latest flow changes): **130 backend tests passed, 4 skipped** (3 browser cases and 1 PostgreSQL contention case); admin lint/build pass; mobile typecheck/lint pass with 17 warnings; all 14 PHP application files pass syntax checks; Docker Compose configuration and patch whitespace checks pass.
- Follow-up implementation includes job-linked rentals, overdue reminders, moderation API wiring, CSRF/session protections, phone redaction, request throttling, Resend/Expo opt-in delivery queue, and Docker/CI scaffolding.
- Latest flow changes: quotation response fields now match the mobile screen; selection errors and duplicate taps are handled; booking confirmation works from both navigation stacks and opens the job/chat; provider submission has a saved state and optional duration; completed work links to reviews; rentals show overdue state and related customer jobs. Account-status refresh failures are visible.
- Notifications now include related request IDs and open the relevant job, quotation, chat or rentals screen. Sending a chat message creates a notification for the other participant; blank messages are rejected. Booking rejects providers who are no longer approved/active.
- PHP provider/listing moderation reloads persisted state and counters; refresh now reloads data; toast text is rendered safely. No fabricated verification log entries are inserted by these actions.
- Static checks for these changes: mobile typecheck passes; mobile lint has 0 errors and 16 existing warnings; admin lint/JavaScript syntax and changed Python syntax pass. Backend, browser, device and PostgreSQL tests were **not rerun** for this change. Priority 2 is not marked release-verified.
- Confirmed scope: existing 23 categories, Resend email, Expo push, lockboxes pending vendor/API details, Docker preparation with hosting deferred.
- Live integrations, browser/device journeys, PostgreSQL contention, deployment execution, independent AI evaluation and submission evidence remain unfinished. No revised completion percentage is claimed before those checks.

The **59.0% summary below is the earlier audit baseline**, before the follow-up implementation in this checkpoint. Its detailed statuses and failures are retained as historical evidence, not the latest release status. The checkpoint above and linked handoff supersede conflicting baseline findings.

# Baseline audit summary - 2026-12-16

| Section | Items | DONE | PARTIAL | MISSING | CANNOT VERIFY | Completion |
|---|---:|---:|---:|---:|---:|---:|
| 0 Decisions | 10 | 4 | 2 | 4 | 0 | 50.0% |
| 1 Foundation | 32 | 12 | 7 | 3 | 10 | 48.4% |
| 2 Module 1 | 36 | 33 | 2 | 1 | 0 | 94.4% |
| 3 Module 2 | 51 | 42 | 6 | 3 | 0 | 88.2% |
| 4 Module 3 | 29 | 25 | 3 | 1 | 0 | 91.4% |
| 5 Module 4 | 36 | 28 | 3 | 5 | 0 | 81.9% |
| 6 Integration | 10 | 2 | 8 | 0 | 0 | 60.0% |
| 7 Non-functional | 8 | 1 | 3 | 4 | 0 | 31.2% |
| 8 Security | 14 | 2 | 5 | 7 | 0 | 32.1% |
| 9 Testing | 34 | 2 | 15 | 17 | 0 | 27.9% |
| 10 CI/CD | 14 | 1 | 0 | 13 | 0 | 7.1% |
| 11 Documentation | 17 | 1 | 2 | 14 | 0 | 11.8% |
| 12 Journal | 7 | 0 | 0 | 7 | 0 | 0.0% |
| 13 Proposal fixes | 9 | 0 | 0 | 9 | 0 | 0.0% |
| **TOTAL** | **307** | **153** | **56** | **88** | **10** | **59.0%** |

## Audit basis

Audited the local `dev_nayana` working tree at commit `c8725be`, which includes `origin/develop` at `1f2cf8b`, on 2026-12-16. This refresh inspects registered backend routes, services, models and migrations, mobile navigation/API calls, both admin clients, test bodies, and repository documentation. It does not certify live deployment, applied database migrations, external project records, or browser/device journeys.

**DONE** means implemented with repository evidence; **PARTIAL** means implementation or validation is incomplete; **MISSING** means no sufficient repository evidence; **CANNOT VERIFY** means external evidence is required. Completion is `(DONE + 0.5 x PARTIAL) / total`; missing and unverifiable items contribute zero. Totals are calculated from the 307 checklist entries in sections 0-13. This measures checklist coverage, not production readiness. Historical observations below do not override this refresh.

## Baseline findings before follow-up implementation - 2026-12-16

- **Validation failures:** backend tests report 122 passed and 1 failed. `test_model_path_is_inside_repository` fails because `ClassificationPipeline.model_path` uses `parents[4]`, resolving to `D:/SUSL/SE SEM 05/ml/models/service-category.joblib`, outside this repository. Admin lint fails on the duplicate `setupEquipmentFilters` declaration at `admin/assets/js/admin.js:663`.
- Admin now has two clients: the React/Vite AI review center (`admin/src/App.tsx`) and PHP operations panel (`admin/index.php`, `admin/pages/`, `admin/api/actions.php`). PHP stores backend JWTs in its session and calls protected FastAPI routes. Service-request/category, equipment, review, and provider moderation, chat investigation, activity logs, CSV exports, and live dashboard counts are implemented. PHP syntax checks and a React production build do not prove browser functionality.
- Provider service-scope changes require admin approval (`profile_service.py`, `provider_scope_change.py`, `test_provider_scope_changes.py`). Provider Jobs reaches `JobDetailScreen`, which opens quotation submission. Quote selection persists an appointment; job tracking has dispatch events and participant-scoped APIs.
- Rentals start **pending**, then the owner accepts them as **reserved**. Handover method/address, delivery fee, customer notes, availability checks, cancellation, and mutual reviews are implemented. `related_request_id` exists in the model but is absent from `ReservationCreate` and the creation service: job linkage is incomplete in both API and mobile flow.
- Local image upload/storage is implemented in `backend/app/api/v1/media.py`, including ownership checks and private request images. Durable production storage/backups are unverified. Mobile location selection and tracking use `ServiceLocationPicker.tsx`, `JobTrackingMap.tsx`, and backend dispatch events; native credentials, permissions, and device behavior remain unverified.
- Payment processing, SMTP email, push delivery, and lockbox integration lack operational implementation evidence. Empty integration files do not establish working features.
- Reservation responses serialize `owner_phone` and `renter_phone`; contact hiding is not satisfied across the product. PHP action handlers need CSRF verification; no CSRF token validation was found.
- Current source migration head is `i390ef12gh34`. No live migration or seed script was executed during this refresh.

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
- **PARTIAL** Final TF-IDF + Logistic Regression model trained and saved - training/evaluation artifacts exist, but the runtime model path resolves outside the repository; the path regression test fails.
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
- **PARTIAL** Link a reservation to a service job - `EquipmentReservation.related_request_id` exists, but `ReservationCreate` and `create_reservation` do not accept/persist a job link.
- **MISSING** Late-return rule (notification or penalty, decide)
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
- **MISSING** Access control tests

### Notifications
- **PARTIAL** Notification engine with event hooks
- **DONE** In-app: new quotation — quotation submission creates a customer notification.
- **DONE** In-app: provider selected — selecting a quotation notifies the selected provider.
- **PARTIAL** In-app: job status change — job start, completion, and request cancellation create notifications; event coverage is not complete for all status transitions.
- **DONE** In-app: equipment reservation - `reservation_service.py` creates booking/lifecycle notifications; regression assertions cover participant notifications.
- **MISSING** Email (SMTP) for the same events
- **MISSING** SMTP account and credentials in `.env`
- **MISSING** Email templates
- **DONE** Notification center with unread count — the registered screen lists notifications and computes unread count from loaded records.
- **DONE** Mark as read — `POST /api/v1/notifications/{notification_id}/read` is scoped to the authenticated notification owner.
- **MISSING** App keeps working if SMTP fails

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
- **PARTIAL** Listing moderation page - PHP service-listings/equipment-rentals pages and `api/actions.php` wire moderation actions; shared JavaScript fails lint and browser behavior is unverified.
- **DONE** Log admin actions
- **DONE** Seed the first admin account — `backend/app/scripts/bootstrap_admin.py` creates an active admin from required environment variables without promoting an existing non-admin user.

---

## 6. Integration

- **PARTIAL** [ALL] Frontend, backend and database connected — mobile/admin clients call the FastAPI API; runtime uses PostgreSQL/Neon, not the proposal's MySQL.
- **PARTIAL** [ALL] Customer flow works: request, category, providers, quotations, select, chat, complete, review — the individual API/UI paths are present, but no end-to-end journey evidence was found and customer completion is provider-driven.
- **PARTIAL** [ALL] Provider flow works: register, approval, find jobs, quote, chat, complete, review — these paths are represented in code, but no end-to-end journey evidence was found.
- **PARTIAL** [ALL] Equipment rental linked to a job - model relationship exists, but neither creation API schema/service nor mobile booking submits the related request.
- **DONE** [ALL] Reviews update ranking scores — matching reads current review data when calculating provider ratings.
- **PARTIAL** [ALL] Notifications fire from every module — quotation, selection, job status, and equipment reservation lifecycle events are wired; email and push remain unavailable.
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
- **MISSING** [ALL] CSRF check
- **DONE** [ALL] CORS limited to the frontend
- **MISSING** [ALL] Rate limiting on login and request endpoints
- **MISSING** [ALL] HTTPS in production
- **MISSING** [ALL] No personal data in logs
- **PARTIAL** [ALL] Contact details hidden between users - chat payloads omit profile contacts, but reservation responses include owner/renter phone numbers. Resolve the disclosure policy and audit all responses.
- **PARTIAL** [ALL] Account deletion and data export, or a note that it is out of scope - authenticated `DELETE /users/me` verifies password, blocks active obligations, and anonymizes account data; export and full retention verification are missing.
- **MISSING** [ALL] AI ethics notes (fair ranking, explainability, human review)
- **MISSING** [ALL] Terms and consent text

---

## 9. Testing

### Unit tests
- **PARTIAL** [M1] Auth, profile and request tests — auth, request, provider job, and dashboard tests exist; profile CRUD coverage is incomplete.
- **PARTIAL** [M2] Ranking, quotation and classifier tests
- **PARTIAL** [M3] Equipment tests
- **PARTIAL** [M4] Chat, notification, review and admin tests - admin API workflow, review eligibility/duplicates, and lifecycle notification assertions exist; dedicated chat authorization and complete notification-route coverage remain missing.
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
- **PARTIAL** [ALL] Final regression test - current backend run has 122 passed and 1 failed; mobile typecheck passes, admin build passes, but admin lint fails. Full system regression remains outstanding.

### Performance and security tests
- **MISSING** [ALL] Response time targets
- **MISSING** [ALL] 50 concurrent users (JMeter or k6)
- **MISSING** [ALL] Database queries under 500 ms
- **MISSING** [ALL] Seed large data and test (or state the tested size)
- **MISSING** [ALL] OWASP ZAP scan
- **PARTIAL** [ALL] Malformed input and access control tests - auth/request, scope, media, tracking, and rental tests cover invalid payloads/unauthorized actors; not all endpoints have negative coverage.
- **MISSING** [ALL] Rate-limit test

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

- **MISSING** [ALL] GitHub Actions: lint, tests, build
- **MISSING** [ALL] Tests must pass before merge
- **DONE** [ALL] Dockerfiles (optional)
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

- Backend base: [backend/app/main.py](backend/app/main.py) registers `api_v1_router` and creates the FastAPI app; [backend/app/api/v1/__init__.py](backend/app/api/v1/__init__.py) registers the implemented routers.
- Authentication: [backend/app/routes/auth_routes.py](backend/app/routes/auth_routes.py) implements `register`, `login`, and `get_me`; [backend/app/core/dependencies.py](backend/app/core/dependencies.py) implements `get_current_user` and `require_role`.
- Equipment/rental: [backend/app/api/v1/equipment.py](backend/app/api/v1/equipment.py) and [backend/app/api/v1/reservations.py](backend/app/api/v1/reservations.py) expose routes; [backend/app/services/reservation_service.py](backend/app/services/reservation_service.py) implements row locking, conflict checks, lifecycle transitions, equipment-state reconciliation, and notifications; focused coverage is in [backend/tests/unit/test_equipment_and_reservations.py](backend/tests/unit/test_equipment_and_reservations.py).
- AI: [backend/app/ai/pipeline.py](backend/app/ai/pipeline.py) currently resolves the model path outside the repository because of `parents[4]` (the regression test fails), applies confidence/margin/similarity gates, and restricts LLM selections to active category names above the configured confidence. [backend/app/ai/scope.py](backend/app/ai/scope.py) rejects several clear non-marketplace intents before model/LLM calls. [backend/app/schemas/classification.py](backend/app/schemas/classification.py) exposes `layer`.
- AI resilience: [backend/app/services/classification_service.py](backend/app/services/classification_service.py) performs five-minute result caching, a 60-per-customer hourly limit, and logs fallback outcomes; [backend/app/ai/groq_classifier.py](backend/app/ai/groq_classifier.py) performs PII scrubbing, JSON validation, timeout handling, and one retry.
- Historical AI evaluation evidence (existing reports; not rerun on 2026-12-16): `ml/src/evaluate.py` completed source-holdout evaluation and refreshed [ml/reports/leave_one_source_out.csv](ml/reports/leave_one_source_out.csv) with accuracies Claude 0.7624, Gemini 0.8141, and GPT 0.8588; [ml/reports/worst_predictions.csv](ml/reports/worst_predictions.csv) was refreshed for error review. `ml/src/compare_baselines.py` ran successfully: word TF-IDF + LogisticRegression 0.8615, word TF-IDF + LinearSVC 0.9060, char TF-IDF + LogisticRegression 0.8496, char TF-IDF + LinearSVC 0.9043. New authored synthetic regression fixtures are documented in [ml/data/evaluation/synthetic/manifest.json](ml/data/evaluation/synthetic/manifest.json); the combined fixture result was 1.0 in-scope accuracy and 0.0 out-of-scope false acceptance. These small fixtures are regression evidence only—not independent human evaluation or a production accuracy claim. The ranking smoke report also records that weighted and price-only ranking tied on its two synthetic scenarios.
- Matching: [backend/app/services/matching_service.py](backend/app/services/matching_service.py) implements `MatchingService.match`; [backend/app/api/v1/matching.py](backend/app/api/v1/matching.py) exposes matching routes.
- Frontend: [mobile/src/navigation/RootNavigator.tsx](mobile/src/navigation/RootNavigator.tsx) routes customer/provider states; [mobile/src/config/env.ts](mobile/src/config/env.ts) selects HTTP unless `EXPO_PUBLIC_USE_MOCK=true`; [admin/src/App.tsx](admin/src/App.tsx) now authenticates admin users and supports provider approval. Admin tokens and auth requests are handled by [admin/src/services/api/admin.ts](admin/src/services/api/admin.ts). The mobile example env selects HTTP with `EXPO_PUBLIC_USE_MOCK=false`.
- Initial admin setup: [backend/app/scripts/bootstrap_admin.py](backend/app/scripts/bootstrap_admin.py) creates the first active admin from environment variables; [backend/tests/unit/test_admin_bootstrap.py](backend/tests/unit/test_admin_bootstrap.py) verifies hashing, role protection, and idempotence; [backend/tests/m4/test_admin_access.py](backend/tests/m4/test_admin_access.py) verifies protected admin login and provider approval.
- Auth/landing UI: [mobile/src/navigation/AuthNavigator.tsx](mobile/src/navigation/AuthNavigator.tsx) reaches `Landing`, `Login`, `RoleSelection`, and `Register`; [mobile/src/features/auth/screens/LandingScreen.tsx](mobile/src/features/auth/screens/LandingScreen.tsx) provides the landing UI. Auth uses the real API by default because `EXPO_PUBLIC_USE_MOCK` must explicitly equal `true` to select mock mode.
- Mobile integration: `RootNavigator.tsx`, `CustomerTabs.tsx`, and `ProviderTabs.tsx` reach jobs, equipment, chat, notifications, quotation, and review screens. `JobDetailScreen.tsx` opens quotation submission. The obsolete `mobile/src/services/api/reservations.ts` file is absent; rental screens call the registered reservation API.
- New test evidence: `backend/tests/unit/test_mobile_rental_flow.py`, `test_quotations.py`, `test_job_tracking.py`, `test_media.py`, `test_reviews.py`, `test_admin_panel_api.py`, and `backend/tests/m1/test_provider_scope_changes.py` assert rental, appointment, tracking, media, review, moderation, and scope-review behavior. Current execution results are below.

- Database: models are under [backend/app/models/](backend/app/models/) and migrations under [backend/alembic/versions/](backend/alembic/versions/). Runtime configuration in [backend/app/core/config.py](backend/app/core/config.py) and [docker-compose.yml](docker-compose.yml) uses PostgreSQL/Neon, which differs from the original MySQL proposal.

## Baseline gaps (see checkpoint for current status)

1. Correct the classifier model path regression and restore a passing backend suite.
2. Resolve the duplicate `setupEquipmentFilters` declaration reported by admin lint, then verify PHP moderation actions in a browser.
3. Test simultaneous PostgreSQL reservations; SQLite does not prove locking. Review admin equipment actions against active-rental invariants.
4. Add complete customer/provider/admin UI journeys and dedicated chat/notification/profile negative tests.
5. Wire optional job linkage through reservation schema, service, and mobile flow if retained in scope.
6. Review PHP CSRF protection, reservation phone disclosure, RBAC, upload handling, and login/request rate limits.
7. Collect independent human/out-of-scope AI data; synthetic ranking scenarios do not establish superiority over price-only ordering.
8. Verify native maps/GPS, durable media storage, and external integrations; decide payment/email/push/lockbox scope.
9. Align naming, mobile/PHP/React architecture, PostgreSQL choice, category taxonomy, and proposal requirements.
10. Establish CI/CD, production migrations, smoke tests, monitoring, backups, frontend tests, acceptance evidence, documentation, and signed project records.

## Code/checklist or proposal disagreements

- WadaLink, WedaLink, and ServiceLink names remain inconsistent.
- Web-only and single-admin-stack descriptions are outdated: Expo mobile, PHP operations admin, and React AI admin coexist.
- Runtime/migrations use PostgreSQL; the original MySQL requirement needs an explicit scope decision.
- `mobile/.env.example` now selects HTTP with `EXPO_PUBLIC_USE_MOCK=false`; runtime values may override it.
- Category seeding provides 23 top-level categories, not 24 categories plus subcategories.
- Proposal instructions to remove mobile/maps conflict with implemented features. Proposal-fix items remain unresolved without agreed scope and an edited proposal.
- Admin moderation decisions are implemented; the previous read-only finding is obsolete. Browser validation remains outstanding.

## Baseline test run results before fixes - 2026-12-16

| Target | Command | Result | Evidence / limitation |
|---|---|---|---|
| Backend suite | From `backend`: `../ml/.venv/Scripts/python.exe -m pytest -q -p no:cacheprovider` | **FAIL: 122 passed, 1 failed, 8 warnings** | `test_ai_completion.py::test_model_path_is_inside_repository`; path resolves outside repository. SQLite tests, not live PostgreSQL. |
| React admin build | From `admin`: `npm run build` | PASS | TypeScript and Vite build succeeded; does not build the PHP operations client. |
| Admin lint | From `admin`: `npm run lint` | **FAIL: 1 parsing error** | Duplicate `setupEquipmentFilters` at `admin/assets/js/admin.js:663`. |
| PHP syntax | `C:/xampp/php/php.exe -l` on all 15 application PHP files | PASS | Syntax only; no authenticated browser workflow or API connectivity test. |
| Mobile typecheck | From `mobile`: `npm run typecheck` | PASS | TypeScript exited successfully. |
| Mobile lint | From `mobile`: `npm run lint` | PASS with 17 warnings | No errors; unused symbols, hook dependencies, and compiler/library compatibility warnings remain. |
| Migration source graph | `./ml/.venv/Scripts/python.exe -m alembic -c backend/alembic.ini heads` | PASS | Single source head `i390ef12gh34`; live database state not checked. |
| Audit consistency | Count section 0-13 status rows; `git diff --check` | PASS | 307 items; section and overall totals agree; no whitespace errors. |

The initial backend run was blocked at import by missing `python-multipart`. Installed the already-declared dependency into the existing `ml/.venv` and reran; the results above are from that rerun. No application code or dependency manifest was changed. Warnings include Starlette/httpx and `datetime.utcnow()` deprecations. No production DB writes, migrations, seed runs, live LLM evaluation, or browser/device sessions were performed.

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

The equipment reservation renter relationship was subsequently corrected: `renter_provider_id` was migrated to `renter_customer_id`, with a foreign key to `customers.customer_id`. Reservation creation and `/my` now use the authenticated customer identity, and reservation status updates require the authenticated provider to own the equipment. At that historical checkpoint, Alembic reported `7g8h9i0j1k2l` and the audit recorded a live Neon foreign-key inspection. Current source head is `i390ef12gh34`; live DB revision was not rechecked on 2026-12-16.
