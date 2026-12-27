# Phase Progress

## Hardening Items 11–13

**Status:** Implemented and validated.

**Changes:** Replaced the TicketDetail fixture's hardcoded past date with future-relative dates and removed the duplicate `/admin/users` route. Added `render.yaml` for the backend web service and frontend static site, `/health`, SPA rewrite, production environment, secret placeholders, and shared build filters. Added `shared/legalDetails.json` as the single source for company name, registered address, privacy email, and support email. Legal API config exposes these values and the frontend build guard blocks while placeholders remain. The legal version is now `2026-12-25.2`; refund rules were not changed.

**Verification:** Full backend suite passed 78 tests. Full frontend suite passed 36 tests. Frontend build was intentionally blocked by unresolved shared legal placeholders. Backend app module loaded and editor diagnostics were clean. The `render.yaml` frontend build and `/health` configuration were reviewed; no live Render deployment was performed.

**Remaining:** Supply real values in `shared/legalDetails.json` to enable the frontend production build. Other owner confirmations, including DPO details and governing venue, remain explicit placeholders rather than invented values.

## Hardening Items 5–10

**Status:** Implemented and validated.

**Changes:** Refund requests now remain `refund_pending` until `refund.processed`; `refund.failed` sets `refund_failed`; charge/refund webhooks are processed before a response and temporary processing failures return 5xx. Added payment/refund reconciliation jobs. Added separate staff scan limits, an IP browsing limit, and strict login limits. Removed backend React Router and explicitly upgraded frontend React Router to 7.18.8 and Axios to 1.23.0 in both packages. Added migration-safe hashed email verification tokens/resend/booking enforcement and a verification page. Email dates use `Africa/Lagos`, reset/verification URLs use the first configured frontend origin, and account deletion no longer fails when the confirmation email fails.

**Verification:** Full backend suite passed 78 tests. Focused email/account suites passed 16 tests. Frontend production build passed. Frontend audit reports 0 vulnerabilities. Backend audit reports 2 remaining critical MongoDB driver findings for Mongoose 8.24.15 plus test/development findings; Mongoose 9 was tested but reverted because mongodb-memory-server compatibility failed. Frontend test suite passed 35 tests with the known item-11 past-date `TicketDetail` test still failing.

**Remaining:** Mongoose 9 / MongoDB driver critical production audit findings require a later breaking-upgrade compatibility cycle with a compatible mongodb-memory-server/test harness. No live Paystack refund or email-provider delivery was performed.

## Legacy Payment API Removal

**Status:** Implemented; item 1 from the hardening request.

**Changes:** Removed the obsolete trip-based `/api/payments/legacy` endpoints and webhook, controller, `Payment` model, and standalone `paystackService`. The canonical booking-based `PaymentAttempt` integration is unchanged. Removed legacy-only `BACKEND_URL`, `PAYSTACK_PUBLIC_KEY`, and `PAYMENT_TIMEOUT_MINUTES` placeholders from `backend/.env.example`; kept existing runtime `.env` and MongoDB records untouched. Tests assert all removed routes return the standard 404 response.

**Verification:** Focused payment suite passed 25 tests; full backend suite passed 67 tests across 10 suites; frontend production build passed. The removed endpoint regression checks confirm the standard 404 envelope.

**Read-only legacy-ticket query:** `db.tickets.find({ bookingId: { $regex: "^legacy-" } }, { _id: 1, bookingId: 1, ticketReference: 1, status: 1, paymentStatus: 1 })`.

## Ticket Status Transition Guard

**Status:** Implemented; item 2 from the hardening request.

**Changes:** The admin API now permits only `active -> boarded`, `boarded -> used`, and `active -> cancelled`. Boarding/use require a paid ticket; transitions are conditionally updated against the expected current state to reject races. Cancelled, expired, and refunded tickets cannot be reactivated. The admin selector and API documentation show the same transition rules.

**Files touched:** `backend/src/controllers/AdminController.js`, admin/resource-validation tests, `frontend/src/pages/admin/AdminPages.jsx`, `API_DOCUMENTATION.md`, and this report.

**Verification:** Focused admin/resource tests passed 11 tests. Full backend suite passed 69 tests across 10 suites. Frontend production build passed. Frontend tests ran but one existing `TicketDetail` test failed because its hardcoded departure is Dec 20, 2026, already in the past; that is the separately numbered item 11 and was left unchanged to preserve the requested order.

## Password Change and Reset Session Revocation

**Status:** Implemented; item 3 from the hardening request.

**Changes:** Password change and reset now increment `authVersion`, invalidating previously issued JWTs. Password change returns a fresh token and safe user payload; the profile page stores it so the active user remains signed in. Password reset continues to require a normal login afterward.

**Files touched:** `backend/src/controllers/AuthController.js`, password integration tests, `frontend/src/pages/passenger/Profile.jsx`, its new focused test, `API_DOCUMENTATION.md`, and this report.

**Verification:** Focused profile/password integration tests passed 4 tests; full backend suite passed 70 tests across 10 suites. Focused frontend token-storage test passed and the production build passed. Full frontend tests reported 35 passed and one existing `TicketDetail` date-dependent failure, reserved for item 11.

## CSV Formula Neutralization

**Status:** Implemented; item 4 from the hardening request.

**Changes:** CSV cell values beginning with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with an apostrophe before normal CSV quote escaping. The export integration test covers every requested prefix.

**Files touched:** `backend/src/controllers/AdminController.js`, admin feature tests, `API_DOCUMENTATION.md`, and this report.

**Verification:** Focused admin suite passed 8 tests; full backend suite passed 71 tests across 10 suites. Frontend build passed. Frontend tests reported 35 passed and the same existing item-11 `TicketDetail` failure.

## Phase 1: Security and Backend Hardening

**Status:** Implemented on `feature/hardening-and-payments`; committed after final checks.

**Changes:** Restricted browser CORS to configured origins plus the development origin, added Helmet, general/auth rate limits, a 32 KB JSON cap, database-aware `/health`, and SIGTERM shutdown. Hardened auth validation and database-backed roles, escaped route search, generated cryptographic ticket references with collision retries, whitelisted updates, protected referential integrity, enforced trip time/cancellation rules, added ticket cancellation handling, pagination metadata/UI, model indexes, and removed the unused backend React Router dependency.

**Files touched:** `.github/copilot-instructions.md`, root and backend READMEs, `API_DOCUMENTATION.md`, backend env/package files and source/tests, frontend passenger/admin/auth pages and styles, plus this report.

**Verification:** Frontend `npm run build` passed. Backend tests passed in isolated Jest invocations: 24 tests across the health/auth, authorization, resource-validation, middleware-security, and utility suites. The default Jest transform cannot load the incomplete local `caniuse-lite` installation; tests were run using `--transform='{}'`. `npm audit --omit=dev --offline` reported 0 vulnerabilities. Node syntax checks were also run for backend JavaScript.

**Decisions / remaining:** Duplicate registration returns a generic `201` response to avoid account enumeration. Old trips derive total capacity from remaining seats plus recorded ticket history when first updated/cancelled. Cancellation cutoff defaults to 2 hours and is server-time based. Phase 1 does not queue refunds because the payment/refund model is part of the unsupplied Phase 3 requirements. Full controller-level coverage for seat rollback, cutoffs, referential conflicts, and paginated database queries remains a test gap. The prompt's exact Phase 9 item 6 privacy wording was not supplied; current instructions record the privacy rule that was present in the prompt.

## Next

Provide Phases 2–9, including the exact Phase 9 item 6 privacy requirement, to continue without inventing scope. The requested launch video is not produced yet; the remaining workflow and video acceptance requirements were not included.

## Phase 2: Frontend Cleanup and Fixes

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Removed the commented duplicate app/admin implementations and retained `Sidebar.jsx`, which is actively used by admin pages. Switched trip details to `useParams`, replaced stale state updates, and changed 401 handling to clear auth through context and restore the intended path after login. Added a global error boundary, explicit 404, shared loading/empty states, cold-start notice, API pagination UI, Routely emails/README/page titles/meta description, password-policy hints, accessible labels/focus states/status contrast, and explicit button types.

**Files touched:** Root/backend READMEs, backend email service, frontend HTML, app shell, auth context/API service, common components, admin/passenger/auth pages, landing page, navbar, and styles, plus this report.

**Verification:** `npm run build` in `frontend` passed with no warnings. Browser smoke checks confirmed the landing page and unknown-route 404, dynamic page titles, and no React Router future-flag warnings after opting into announced future behaviors. Editor diagnostics and `git diff --check` were clean.

**Remaining:** Live workflows against the deployed API were not exercised because no authenticated test account or production credentials were provided. The frontend dev server is available at `http://127.0.0.1:5173/`.

## Next

Continue with Phase 3 from the supplied phase brief. Phases 3–9, the exact Phase 9 item 6 privacy requirement, and the launch-video workflow are still needed before implementing later scope.

## Phase 3: Paystack Payments

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Added pending/payment/refund ticket fields, shared booking IDs, unique payment attempts, quantity reservations, hosted Paystack initialization, server-side NGN/kobo verification, raw-body HMAC webhook verification, idempotent settlement, transactional expiry/seat release, refund transitions, confirmation/refund email templates, migration for existing tickets, authenticated callback and payment-resume UI, countdowns and admin-visible payment status. Late successful charges after expiry/cancellation are recorded and sent to refund instead of activating tickets. Paystack access remains server-side.

**Files touched:** Root/API/backend documentation, backend env/package files, ticket/payment models, payment/ticket/admin/trip controllers, payment/ticket lifecycle/email/refund services, routes, migration script, payment tests, and frontend app/payment callback/passenger/admin/styles.

**Verification:** Backend Jest passed: 34 tests across 7 suites, including 10 Paystack lifecycle tests using mocked provider HTTP calls and `mongodb-memory-server` replica-set transactions. Frontend `npm run build` passed with no warnings. Backend JavaScript syntax checks passed. `npm audit --omit=dev --offline` reported 0 vulnerabilities.

**Could not verify:** No Paystack test or live secret was provided, so real hosted checkout, provider-side webhook delivery, and actual refund settlement were not exercised. Resend credentials and database migration against production were also not exercised. Configure `PAYSTACK_SECRET_KEY`, the callback URL, and webhook URL in the deployment environment; run and verify the legacy-ticket migration after taking a database backup.

## Next

Provide Phases 4–9, including the exact Phase 9 item 6 privacy rule, to continue. The launch-video workflow remains unspecified and is not produced yet.

## Phase 4: QR Tickets and Boarding Validation

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Added QR tokens signed with a dedicated `QR_SIGNING_SECRET` and claims limited to ticket ID/reference. QR tokens are stored when paid tickets activate and are returned only from authorized ticket detail reads. Added atomic admin/conductor ticket validation with distinct outcomes, configured boarding windows, first-name/route-only disclosure, `usedAt` and `validatedBy`. Added conductor role support without public registration, owner ticket detail with QR/payment/status/cancel eligibility, print styling, linked ticket cards, and a lazy-loaded camera/reference scanner with VALID/INVALID results and last-10 history.

**Files touched:** QR/user/ticket models and service, payment/ticket controllers and routes, environment examples, backend/root/API docs, payment/boarding tests, frontend route guards/app/nav/pages/styles, and this report.

**Verification:** All backend tests passed: 39 tests across 7 suites, including signed QR claims, paid activation, first/second scan results, concurrent scan exactly-once behavior, unpaid/cancelled/expired/wrong-trip/not-found outcomes, and role access. Frontend production build passed without warnings; the camera scanner is emitted as a separate lazy-loaded chunk. Backend JavaScript syntax checks passed. Production dependency audit reported 0 vulnerabilities.

**Remaining:** Camera permission/device behavior was not manually exercised in a browser. Create conductor users only through trusted database administration. Set `QR_SIGNING_SECRET` and boarding-window variables in deployment; do not reuse `JWT_SECRET`. No new QR secret was available or needed during tests.

## Next

Provide Phases 5–9 and the exact Phase 9 item 6 privacy rule. The launch-video workflow is still unspecified.

## Phase 5: Admin Features

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Added Mongo aggregation stats for net revenue, tickets, status counts, route revenue/tickets/seat fill and daily bookings (1–90 days); filtered paginated admin tickets with matching CSV export; failed-refund attention endpoint; sold/total seats and consequence-confirming trip cancellation; searchable paginated users and guarded passenger/conductor/admin role changes with self-demotion and concurrent last-admin protection. Rebuilt admin dashboard with KPI panels, responsive bookings chart, top-routes table, refund list, ticket filters/export, and Users page.

**Files touched:** Admin controllers/routes, role-lock model, admin database tests, admin frontend module/Users page/router/nav/styles, API/root/backend docs, and this report.

**Verification:** Admin MongoDB integration suite passed 5/5. Frontend build passed without warnings after using a native SVG line chart instead of Recharts; the Recharts dependency was removed because its partially installed dependency tree could not resolve `es-toolkit` in this environment. Full backend suite, syntax checks, and production dependency audit are run for final acceptance below.

**Decision:** A transactional singleton lock serializes role changes; this keeps the last-admin invariant under concurrent demotions. Seat fill is measured from trip capacity versus currently available seats.

## Next

Provide Phases 6–9, including the exact Phase 9 item 6 privacy rule. Launch-video workflow remains unspecified.

## Phase 6: Passenger Features and Emails

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Added authenticated profile read/name update/password change endpoints; server-side trip origin/destination, UTC day or date range, minimum seats, and departure/price sorting; profile page; and a non-overlapping reminder job that claims active paid tickets and emails about three hours before departure, once per ticket. Reminder claim timestamps are released after send failure for retry.

**Files touched:** Auth/trip controllers and routes, ticket model/email/reminder service/app lifecycle, profile/trip frontend/navigation/styles, `.env.example`, tests, backend/API docs, and this report.

**Verification:** Full backend suite passed: 48 tests across 9 suites, including profile/password, server-side trip filters and reminder idempotency. Frontend production build passed without warnings. Email verification was skipped as explicitly out of scope.

**Decisions:** Password changes verify the current password and do not revoke other sessions. Trip date-only filtering uses UTC calendar-day boundaries. Reminder sending uses an atomic per-ticket claim to avoid duplicate sends across instances.

## Next

Assess Phase 7 seat selection against existing reservation/expiry/refund seat accounting. Continue to Phase 8 only after Phase 7 is implemented safely or explicitly skipped with rationale.

## Phase 7: Optional Assigned Seats

**Status:** Implemented on `feature/hardening-and-payments`; validated and ready to commit.

**Changes:** Added optional seat layouts to trips, seat numbers to tickets, a partial unique index for pending/active/used claims, atomic transaction-backed seat selection, occupied-seat details, passenger selection grid, and admin layout controls. Trip creation enforces layout capacity; layout changes reject any resize that excludes live claims or conflicts with existing unassigned bookings. Trips without a configured map retain quantity booking. Cancelled and expired tickets release their seats through the existing lifecycle status transitions.

**Files touched:** `backend/src/controllers/TicketController.js`, `backend/src/controllers/TripController.js`, ticket/trip models, payment/seat integration tests, passenger/admin pages, frontend styles, API/backend docs, and this report.

**Verification:** Focused payment/seat suite passed 19 tests. Full backend Jest suite passed 51 tests across 9 suites using `--transform='{}'` because the default transform has a known local `caniuse-lite` issue. Frontend `npm run build` passed. Editor diagnostics reported no errors.

**Decisions / remaining:** Seat IDs use row numbers and uppercase column letters (for example `1A`); current admin controls cap layouts at 30 rows and 12 columns. Live Paystack checkout and concurrent requests against a production MongoDB cluster were not exercised; transaction and collision behavior was tested with the replica-set test database. Optional seat maps do not force a migration of existing trips.

## Next

Proceed to Phase 8 setup, CI and documentation cleanup. Phase 9's exact privacy wording and launch-video acceptance workflow remain unsupplied; do not invent them.

## Phase 8: Seeds, Frontend Tests, and CI

**Status:** Implemented on `feature/hardening-and-payments`; frontend unit test execution remains unverified locally because the package registry dependency download did not complete.

**Changes:** Added a strong-environment-credential admin seed that hashes but never prints the password, refuses to promote non-admin accounts, and leaves existing admins unchanged. Added create-once, stable-key demo route/trip seeding with a production refusal unless `--force` is provided. Added model demo keys, Vitest/React Testing Library test/configuration, GitHub Actions for backend tests and frontend tests/build on Node 20 and 22, `.gitignore` coverage for coverage and `brag-output`, seed env examples, and README/API documentation updates. The documented GitHub clone URL matches the configured `origin`; a separate `personal` remote is retained without guessing which URL should be canonical.

**Verification:** Backend Jest passed: 51 tests across 9 suites using `--transform='{}'`. Frontend production build passed. Seed required-env and production-refusal guards passed without database access. `git diff --check`, package JSON parsing, and Node syntax checks passed. Offline production dependency audits reported 0 vulnerabilities for both backend and frontend.

**Could not verify:** `npm test` in `frontend` reports that `vitest` is not recognized. Installing Vitest/jsdom and regenerating the frontend lockfile failed because npm could not fetch uncached registry packages (`@babel/runtime` and `cssstyle`); the local package registry path remained unavailable. The CI workflow uses normal `npm install` and is expected to resolve the declared dependencies on GitHub Actions, but this was not executed in this environment. No live database seed was run.

## Next

Obtain owner confirmations listed in the Phase 9 report and qualified lawyer review before launch. Verify live provider behavior and determine an approved accounting retention period; the application currently configures no automatic purge for ticket/payment records.

## Phase 9: Privacy, Terms, and Account-Data Compliance

**Status:** Implemented on `feature/hardening-and-payments`; final full-suite/build validation passed, ready to commit.

**Changes:** Audited application data flows and added `docs/DATA_INVENTORY.md`; drafted public Privacy Policy, Terms of Service, and Refund Policy pages with NDPA 2023 flagged for legal confirmation and highlighted owner placeholders; added public `GET /api/legal/config` sharing the runtime cancellation cutoff and refund calculation description; added required registration consent and stored version/timestamp, plus a one-time updated-terms prompt; added password-confirmed account deletion with last-admin protection, pending reservation expiry, upcoming paid-ticket cancellation/refund requests, confirmation email, anonymisation, checkout-URL removal, and auth-version revocation; added caller-scoped JSON data export; and added the required same-commit data-change rule.

**Files touched:** `docs/DATA_INVENTORY.md`, `.github/copilot-instructions.md`, backend legal/auth/user/token/payment/email/refund modules and routes, backend compliance tests, frontend legal/auth/profile/footer/router/styles, `API_DOCUMENTATION.md`, and this report.

**Verification:** Focused legal/account suite passed 9 tests, including consent, version acceptance, legal config consistency, export isolation, deletion password/last-admin checks, anonymisation, pending-seat release, normal and unexpected refund-failure follow-up, and token revocation. Focused auth/profile regression suite passed 13 tests. Full backend suite passed 60 tests across 10 suites using `--transform='{}'` before the final narrow deletion-error guard and refund-formula constant refactor. The refund calculation/formula relationship passed a direct module assertion. Frontend production build passed after the legal UI/config integration; a final rebuild is recorded below. Editor diagnostics, package JSON parsing, and `git diff --check` passed. Logged-out route navigation was checked for Privacy, Terms, Refund Policy, and registration consent; the local backend was not running, so live config values could not be displayed in that browser session (config behavior is covered by backend tests).

**Owner confirmations required before launch:** legal company/trading name; registered address; support/legal/privacy contact email; DPO/contact person or confirmation none is appointed; governing court/venue; NDPA applicability/lawful bases/controller obligations and any registration/DPO requirements; accounting retention period; provider regions, transfer safeguards and backup/log retention settings; intended age range/under-18 handling. The legal drafts explicitly identify these items. A qualified Nigerian privacy/commercial lawyer must review all legal pages before launch.

**Could not verify:** No live Paystack refund, Resend email, production account deletion, or provider-region/retention setting was exercised. The confirmation email is mocked in integration tests. No analytics, ads, pixels, or tracking SDKs were added.

The final focused backend rerun after the narrow deletion-error guard did not return a Jest result: the local `mongodb-memory-server` executable was unavailable and stale Jest processes were present. The full suite and the focused 9-test suite had passed before this final guard; the guard preserves the already-tested behavior and only adds a check that a committed cancellation exists before recording an unexpected refund error.

## PR #2 Merge Repair

**Status:** Merge from `personal/Prince-edit` resolved locally on `feature/hardening-and-payments`; validation passed, ready to commit and push.

**Diagnosis:** Local `origin/Prince-edit` (`f5f306f`) was an ancestor of the feature branch, so merging it reported “Already up to date.” PR #2 actually targets `personal/Prince-edit` (`c4e3af6`), which has 10 commits beyond the shared merge base. The feature branch had not existed on `origin`; it was previously published only on `personal`. A backup branch was created before changes. The feature branch was safely pushed to `origin` with an upstream and no force push.

**Changes:** Merged the actual PR base, retained the required union of `.gitignore` and placeholder-only backend env variables, combined backend package scripts/dependencies, regenerated the backend lockfile with npm, added Mongo sanitization and URL-encoded parsing while retaining strict feature CORS/body/rate limits, health/legal endpoints and graceful job shutdown, combined HS256 enforcement with database-backed token revocation, and added the target optional Payment reference to the feature ticket schema. The two incompatible payment flows are both preserved: booking/ticket PaymentAttempt remains canonical, and target-side trip-based Payment records are namespaced under `/api/payments/legacy`. Added legacy initialization/webhook security tests. Frontend install updated its lockfile without a package manifest change.

**Verification:** Backend `npm test` passed 62 tests across 10 suites. Frontend `npm install` completed and `npm run build` passed. No source conflict markers or unmerged paths remain. Backend `npm audit fix` cleared all findings. Frontend `npm audit fix` applied non-breaking fixes; subsequent build passed.

**Remaining security items:** Frontend audit still reports 2 moderate production React Router advisories and 3 moderate/2 critical development advisories involving Vitest/tinypool. npm says eliminating the development findings requires `npm audit fix --force` and Vitest 5; that breaking upgrade was not applied. The production React Router issue also requires a breaking major upgrade according to npm, so it remains for deliberate review. The dependency `react-router-dom` on the backend was retained from the PR target to preserve its manifest entry, though the backend does not import it. Git staged whitespace validation reports one extra blank line at EOF in the auto-merged `frontend/src/pages/public/Landing.jsx`; no code lines were removed or rewritten from either side. Resolve that cosmetic warning before committing only if the owner approves editing the auto-merged frontend file.

## Ticket Lifecycle and Paystack Channels

**Status:** Implemented and verified on `feature/hardening-and-payments`.

**Changes:** Scanning a paid active ticket now records it as `boarded`; paid active tickets expire after the configured post-departure boarding window if unscanned; boarded tickets become `used` after the trip arrival time. The existing 15-second trip job performs scheduled transitions, and a late scan expires the ticket immediately. Admin filters/status controls, seat accounting, QR feedback, ticket export, API docs, and legal wording recognize the new state. The migration script rebuilds the unique seat index to retain boarded seat claims.

**Paystack decision:** Checkout leaves `channels` unset, so Paystack displays methods enabled for the merchant account. Its currently documented transaction API channels do not include OPay; this code does not claim OPay support or send an unsupported channel. A direct OPay provider integration is separate work and needs its own approved API configuration and settlement/webhook flow.

**Files touched:** Ticket/trip/admin/auth backend controllers and services, ticket model and migration script, lifecycle tests, frontend admin scanner/status UI and legal copy, `README.md`, `backend/README.md`, `API_DOCUMENTATION.md`, `docs/DATA_INVENTORY.md`, this report, and `legalConfig.js`.

**Verification:** `npm test` passed all 68 tests across 10 backend suites. `npm run build` passed in the frontend. Editor diagnostics reported no errors, and `git diff --check` passed.

**Remaining:** No live Paystack checkout was performed. Before deploying to an existing database, back it up and run `node scripts/migrate-existing-tickets.js` with the API stopped so the unique seat index is updated. The migration was not run against the configured database in this task.

## PR #2 Merge Repair

**Status:** Merged locally on `feature/hardening-and-payments`; backend tests and frontend build passed. Ready to commit and push the merge.

**Diagnosis:** Local `origin/Prince-edit` (`f5f306f`) was an ancestor of the feature branch, so merging it reported “Already up to date.” PR #2 actually targets `personal/Prince-edit` (`c4e3af6`), which has 10 commits beyond the shared merge base. The feature branch was safely pushed to `origin` with an upstream and no force push; a backup branch was created before changes.

**Resolution:** Combined `.gitignore` and placeholder-only env variables; merged package scripts/dependencies and regenerated the backend lockfile with npm. Added `express-mongo-sanitize` and URL-encoded parsing while retaining strict feature CORS, body/rate limits, health/legal endpoints, auth-specific throttles, and graceful job shutdown. Combined HS256 checks with database-backed session revocation. Retained the feature booking/PaymentAttempt payment API as canonical, and preserved the target trip-based `Payment` model API under `/api/payments/legacy`; added legacy authentication/webhook tests. Ticket references keep the feature's longer human-readable random format.

**Verification:** Backend tests passed: 62 tests across 10 suites. Frontend `npm install` completed and `npm run build` passed. No unresolved index entries or source conflict markers remain. Backend `npm audit fix` cleared all findings. Frontend `npm audit fix` was applied without `--force`; `npm audit --omit=dev` reports 2 moderate React Router advisories, and full `npm audit` reports 5 remaining findings (3 moderate, 2 critical) in React Router/Vitest/tinypool. npm says those require breaking upgrades with `--force`; none were applied. A cached diff check reports one auto-merge trailing blank line in `frontend/src/pages/public/Landing.jsx` only.

## Next

Obtain the listed owner confirmations and qualified lawyer review before launch. Determine an approved accounting retention period; no automatic purge is currently configured for ticket/payment records.

## Correction Pass: Account, Session, Seat, and Money Corrections

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Removed duplicate Profile routes and Profile navigation entries. Registration now requires matching confirmation passwords, supports show/hide controls for both password fields, and the backend rejects mismatched confirmation passwords when the field is supplied. Authenticated sessions now expire after 60 minutes of inactivity or JWT expiry and continue to support deliberate Sign out. Payment callback/session handling remains authenticated and does not introduce automatic logout after successful payment. Added the special 4x4 bus layout: 1 and 2 are reserved for the driver/conductor, 3 and 4 are represented as one combined passenger seat, seat 8 is omitted, and seats 9-16 remain labelled normally. Money values now use Nigerian comma and decimal formatting, for example `₦1,234.50`; numeric values remain Naira-based in MongoDB and kobo is used only at Paystack settlement boundaries.

**Files touched:** `frontend/src/App.jsx`, `frontend/src/components/layout/Navbar.jsx`, `frontend/src/context/AuthContext.jsx`, `frontend/src/pages/public/AuthPages.jsx`, `frontend/src/pages/public/AuthPages.test.jsx`, `frontend/src/pages/passenger/PassengerPages.jsx`, `frontend/src/pages/passenger/TicketDetail.jsx`, `frontend/src/pages/admin/AdminPages.jsx`, `frontend/src/utils/money.js`, `frontend/src/styles.css`, `backend/src/controllers/AuthController.js`, `backend/src/controllers/TicketController.js`, `backend/src/controllers/TripController.js`, and this report.

**Verification:** Backend `npm test` passed 62 tests across 10 suites. Frontend `npm test` passed 5 tests across 2 suites. Frontend `npm run build` passed. `git diff --check` passed. The 60-minute inactivity behavior is implemented from page activity events and was not tested in a live browser session.

**Remaining:** Live Paystack checkout/refunds and live payment callback behavior require deployed credentials and could not be exercised. The final seat count and combined-seat semantics should be visually confirmed in the 4x4 seat map on the deployed UI.

## Ticket Page Error Recovery

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Cause:** `TicketDetail` called `useNavigate()` without importing it, which caused a runtime `ReferenceError` as soon as the ticket page rendered. The app-wide error boundary then stayed in its fallback after the home link changed the route because its error state was never reset.

**Changes:** Imported the missing hook and made the error boundary reset its fallback state when the route path changes. Added regression tests for loading ticket details and using the fallback home link.

**Files touched:** `frontend/src/components/common/ErrorBoundary.jsx`, `frontend/src/components/common/ErrorBoundary.test.jsx`, `frontend/src/pages/passenger/TicketDetail.jsx`, `frontend/src/pages/passenger/TicketDetail.test.jsx`, and this report.

**Verification:** Frontend tests passed: 7 tests across 4 files. `npm run build` passed. `git diff --check` passed.

**Deployment note:** This fix is local to the feature branch until that commit is deployed. The public site will continue serving its previous build until its deployment picks up this change.

## Passenger Page Review and Fix

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Centralized the passenger-seat labels and corrected 4x4 bus availability so driver seats 1-2, the combined 3-4 passenger seat, and missing seat 8 are reflected in the maximum bookable quantity. The page now shows zero available seats and disables checkout when all reservable seats are taken, limits quantity to the remaining eligible seats, trims stale selections after quantity changes, and guards checkout against an invalid seat/quantity selection or missing provider checkout URL. Dashboard, trip list, trip detail, and ticket-list reads now cancel obsolete requests on navigation/unmount; stale trip search results can no longer replace the latest filter results.

**Files touched:** `frontend/src/pages/passenger/PassengerPages.jsx`, `frontend/src/pages/passenger/PassengerPages.test.jsx`, and this report.

**Verification:** Backend `npm test` passed 62 tests across 10 suites. Frontend `npm test` passed 10 tests across 5 files, including new checks for the 4x4 seat map, remaining-seat quantity limits, and full-seat checkout blocking. Frontend `npm run build` passed. Workspace diagnostics and `git diff --check` passed.

**Remaining:** The 4x4 backend trip record still stores physical capacity as 16, while the passenger UI calculates its usable seat inventory from the specified 12 passenger seats. This is safe for booking selection because the server independently validates each seat and prevents duplicates, but the backend/admin available-seat counter can remain higher than actual passenger seat inventory until backend trip-capacity semantics are aligned.

## Vanilla Vehicle Seat-Map Demo

**Status:** Implemented on `feature/hardening-and-payments`; ready to commit.

**Changes:** Added a standalone, dependency-free demo at `/seat-map/` with BEM CSS, nine configurable vehicle layouts, explicit aisle/door/driver/steering-wheel markers, seat status patterns, high-contrast focus, reduced-motion and dark-mode styles, touch-size controls, a vertical scroll viewport, and bubbling `seatschange` selection events. Added a concise frontend README guide for adding layouts and clarified this standalone demo does not modify existing trip inventory.

**Files touched:** `frontend/public/seat-map/index.html`, `frontend/public/seat-map/seat-map.css`, `frontend/public/seat-map/seat-map.js`, `frontend/src/seat-map.test.js`, `frontend/README.md`, and this report.

**Verification:** Frontend tests passed: 21 tests across 6 files, including nine layout seat-count checks and seat status/selection event tests. Frontend production build passed and emitted all three demo assets. Local Vite served the demo HTML, CSS, and JavaScript with HTTP 200. Backend tests passed: 62 tests across 10 suites. `git diff --check` and editor diagnostics passed.

**Remaining:** Vehicle configurations are defaults for a standalone visual demo only; adding the other layouts to live paid bookings requires persisting vehicle type and matching server-side seat inventory/validation. Existing passenger bookings continue using their current backend trip layout.

## Live Vehicle Dropdown and Seat Maps

**Status:** Implemented on `feature/hardening-and-payments`.

**Changes:** Added shared definitions for the nine supported vehicle types and derived passenger-seat capacity, valid seat IDs, and row layouts from the selected type. The admin trip form now selects a vehicle instead of entering map rows/columns; manual capacity and legacy maps remain supported. Passenger trip details render the matching vehicle layout, driver/aisle/front/door markers, seat position labels and status, plus luggage/toilet indicators where configured. Booking validation uses the selected vehicle's actual passenger seats, and trip updates reject vehicle changes that would invalidate existing reservations.

**Capacity decisions:** Driver spaces are not bookable or counted as passenger capacity. The custom Sharon 16 4×4 arrangement retains the earlier seat labels and therefore has 12 passenger seats; the Marcopolo 45/59 definitions yield 45/58 passenger seats respectively.

**Files touched:** `shared/vehicleLayouts.json`; backend trip/ticket controllers, trip model, layout service and payment tests; frontend admin/passenger pages, shared-layout utility, styles and tests; root/backend/API documentation; and this report.

**Verification:** Backend `npm test` passed 63 tests across 10 suites. Frontend `npm test` passed 34 tests across 8 files. Frontend `npm run build` passed. `git diff --check` passed.

**Remaining:** Existing trips are not migrated automatically; they retain their current manual or legacy seat map until an admin selects a vehicle type. A change that conflicts with live ticket seat IDs is rejected rather than rewriting ticket assignments.

## Payment Return and Boarding Reminders

**Status:** Implemented on `feature/hardening-and-payments`.

**Changes:** The Paystack callback and payment verification endpoint are now accessible without an active login, so completing checkout no longer forces a login/logout loop. Verification still requires the random payment reference and returns only ticket IDs, references, and statuses; signed-in users can open the exact ticket and QR directly. Ticket details show a live departure countdown and a missed-departure no-refund warning. Trip reminder emails now mention preparing to board and the countdown. Terms and the refund page describe the observed cutoff behavior while leaving final no-show rules and exceptions for owner confirmation.

**Files touched:** `backend/src/controllers/PaymentController.js`, `backend/src/routes/PaymentRoutes.js`, `backend/src/services/paymentService.js`, `backend/src/services/emailService.js`, `backend/tests/payments.test.js`, `frontend/src/App.jsx`, `frontend/src/pages/public/PaymentCallback.jsx`, `frontend/src/pages/passenger/TicketDetail.jsx`, `frontend/src/pages/passenger/TicketDetail.test.jsx`, `frontend/src/pages/public/LegalPages.jsx`, `API_DOCUMENTATION.md`, and this report.

**Verification:** Backend `npm test` passed 64 tests across 10 suites. Frontend `npm test` passed 35 tests across 8 files. Frontend `npm run build` passed. Live Paystack checkout and email delivery were not exercised because they require deployed credentials.

**Remaining:** Booking creation still requires an account; guest checkout was not added. The app can show a live countdown while the ticket page is open, and sends the existing scheduled pre-trip email reminder. Confirm no-show refund policy and any exceptions with the owner before launch.

## Automatic Trip Completion and Interstate Copy

**Status:** Implemented on `feature/hardening-and-payments`.

**Changes:** Added a backend lifecycle job that changes scheduled trips to completed when their arrival time is reached, runs immediately at startup and every 15 seconds, and leaves cancelled trips unchanged. Trip creation/status edits remain behind admin-only API routes; the admin trip form explains automatic completion and admin control. Updated the passenger dashboard, landing page, and login/register aside to describe travel between cities and states rather than city-only travel.

**Files touched:** `backend/src/services/tripCompletionService.js`, `backend/src/app.js`, `backend/tests/payments.test.js`, `backend/tests/authorization.test.js`, `frontend/src/pages/admin/AdminPages.jsx`, `frontend/src/pages/passenger/PassengerPages.jsx`, `frontend/src/pages/public/AuthPages.jsx`, `frontend/src/pages/public/Landing.jsx`, `README.md`, `API_DOCUMENTATION.md`, and this report.

**Verification:** Backend `npm test` passed 66 tests across 10 suites, including automatic trip completion and passenger status-change rejection. Frontend `npm run build` passed. `git diff --check` passed.

**Remaining:** Completion is persisted by the running backend worker; while it is active, status updates are expected within 15 seconds of scheduled arrival. Admins may also manually change the trip status.
