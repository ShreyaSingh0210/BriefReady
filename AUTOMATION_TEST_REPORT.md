# BriefReady local verification

The working tree is uncommitted. No live inbox was read and no client was contacted. No production database migration, public deployment, billing change or provider approval was performed.

## Test runs

| Check | Baseline | Updated |
|---|---|---|
| Backend pytest | 160 passed | 168 passed, one existing Python deprecation warning in app/core/pages.py |
| Frontend Vitest | 26 passed | 26 passed |
| Playwright Chrome | No complete baseline recorded | 25 passed including two new phone-sized simulations |
| Frontend type check, build and ESLint | — | Passed |
| Ruff on app, test_private.py and evaluate_intake.py | — | Passed |
| Migration | — | SQLite upgrade 001 to 002, repeat upgrade and downgrade with an existing account preserved |
| Rule classifier | — | 216 of 252 matched, 36 routed to Uncertain. [Full metrics](MESSAGE_CLASSIFICATION_GUIDE.md) |

Run python -m pytest -q in backend. Run npm run build, npm run lint, npm test and npm run e2e -- --workers=1 --timeout=60000 in frontend. Browser tests use the local FastAPI development server, isolated storage, test email and demo inference. Browser viewport checks are simulated, with no physical-device testing.

## Feature status

| Feature | Status | Evidence or remaining dependency |
|---|---|---|
| Freelancer authentication, workspace and manual input | IMPLEMENTED_AND_TESTED | Local browser signup, workspace, sessions, reply review and access tests |
| Galaxy opening and phone layout | IMPLEMENTED_AND_TESTED | Browser document motion, skip, reduced motion and rotation checks |
| Conversation selection, correction, local deduplication and import | IMPLEMENTED_AND_TESTED | Single-thread guard, duplicate suppression, ownership and simulated inbox |
| Gmail OAuth, sync, pagination recovery and delivery | IMPLEMENTED_AND_MOCK_TESTED | Simulated OAuth, cursor recovery, invalid credentials, recipient checks, duplicate suppression and ambiguous send outcome |
| Instagram professional OAuth and incoming text | IMPLEMENTED_AND_MOCK_TESTED | Simulated token exchange, signed messages, pause and disconnect |
| WhatsApp test-number webhook | IMPLEMENTED_AND_MOCK_TESTED | Signed incoming text, replay suppression and blocked send |
| Real Google/Meta connections and live verification mail | AWAITING_CREDENTIALS | Test account grants, server secrets, HTTPS registration and verification sender needed |
| Public Gmail and Meta use | AWAITING_PLATFORM_APPROVAL | Eligibility, data handling, review and permissions require confirmation |
| WhatsApp automatic delivery under zero-spend policy | BLOCKED_BY_FREE_TIER | App blocks provider sends because cost cannot be guaranteed. Manual handoff remains available |
| Questions and design previews | IMPLEMENTED_AND_TESTED | Local café and fashion previews, dependency logic, optional fields and edits |
| External analysis and structured suggestions | IMPLEMENTED_AND_MOCK_TESTED | Validated proposals, quote mismatch, duplicate layouts, unavailable model and stored job result. No end-to-end live model validation of these new schemas |
| Secure invitation and independent release | IMPLEMENTED_AND_TESTED | Inactive link rejection, wrong recipient, replay, stale edits, expiry, revocation, client challenge and submission |
| Saved client responses, revision review and final approval | IMPLEMENTED_AND_TESTED | Both fictional projects reached approved snapshots with answers and selected design evidence |
| Full automatic semantic reconciliation | PARTIALLY_IMPLEMENTED | Local updates compare decisions and flag changes. Manual and fictional projects can request an AI comparison of up to three retained replies. Human review remains necessary |
| Hosted automation and delivery tracking | PARTIALLY_IMPLEMENTED | Claim-based temporary AI jobs, checkpoints, controlled tick and safe unknown delivery. Scheduler unconfigured. Provider acceptance does not guarantee delivery or read receipts |
| Complete historical two-way import, user-managed WhatsApp onboarding and per-recipient delivery receipts | NOT_IMPLEMENTED | Current inbox only supports eligible incoming text. No personal account scraping |
| Approved production release | NOT_IMPLEMENTED | Explicit approval required before commit, push or deployment |

### Scenarios

The café and fashion simulations each created a workspace, selected an incoming message, inspected domain-specific questions and previews, edited the introduction, saved a draft, approved it, simulated delivery, opened the client link in a separate browser context, verified, submitted answers, selected a favourite, reviewed the revised brief and approved it. Recovery tests use controlled failures. These include provider interruption, incorrect evidence, incomplete design variation, expired credentials and policy restrictions.

### Remaining gaps

Real connected text stays on the server's local rules path. Hosted model calls for those messages are disabled pending platform compliance and consent review. The preview is a responsive representation rather than an exact interactive replica of every client round. Design editing uses a controlled vocabulary and regeneration replaces a set. Disliking hides a concept during the session. Written feedback persists. Unsaved changes can be lost on navigation. The final approved snapshot is replaceable, with an activity trail and no complete historical snapshot browser. Production PostgreSQL, hosted scheduling, genuine inbox-to-client delivery, actual quotas and provider review are unverified.

Read the [architecture](AUTOMATED_CLIENT_INTAKE_ARCHITECTURE.md), [walkthrough](AUTOMATION_WORKFLOW.md), [integration checklist](INTEGRATION_SETUP_GUIDE.md) and [release checklist](FREE_TIER_DEPLOYMENT_GUIDE.md) for reproduction and rollout.
