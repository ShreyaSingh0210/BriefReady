# BriefReady workspace upgrade

This is a local, uncommitted change. See the [test report](AUTOMATION_TEST_REPORT.md), [walkthrough](AUTOMATION_WORKFLOW.md), [setup](INTEGRATION_SETUP_GUIDE.md), [privacy notes](SECURITY_AND_PRIVACY.md), [classification results](MESSAGE_CLASSIFICATION_GUIDE.md) and [hosting limits](FREE_TIER_DEPLOYMENT_GUIDE.md).

## Data flow

React and Zustand reuse the existing private workspace, cookie and manual analysis routes. FastAPI enforces ownership. SQLAlchemy uses development SQLite or production PostgreSQL. A connection belongs to one account and channel. A remote account hash is unique. Selection combines incoming text from one conversation in chronological order. Selection copies the source into the project. Linking updates opens them for manual review. The complete mailbox is never a batch of new projects.

The local path uses industry vocabulary scores, evidence excerpts, conditional questions, history suppression and three design specifications. The existing manual analysis path still supports extraction, claim review, conflicts, reply matching and deliverables. The queued analysis route checks consent and requires an exact match to the approved original selection for connected projects. Other model actions are blocked for those projects. With consent on manual or fictional projects, the AI path uses the existing sequential Groq openai/gpt-oss-120b and Cloudflare @cf/google/gemma-4-26b-a4b-it adapters. Eligible errors trigger fallback within the existing timeout and attempt limits. The model returns a Pydantic proposal or design specifications. Exact quote validation checks source presence, which alone cannot prove that an interpretation is correct. An invalid or incomplete proposal leaves the draft intact.

React renders validated palettes, typography, headings, sections, calls to action, industry motifs and split, grid or poster compositions. These are illustrative website previews. No paid image API, generated executable code or remote assets are required. Local templates cover a fixed set of industries.

## New source files

- backend/app/providers.py handles transport, Gmail parsing and history, token exchange and replies.
- backend/app/routes/channels.py handles consent, inbox, filtering, webhooks and scheduled synchronization.
- backend/app/intake.py defines request detection and design schemas. backend/app/synthesis.py builds evidence and validated AI proposals.
- backend/app/routes/studio.py manages selection, versions, approvals, AI jobs, release and status.
- backend/migrations/versions/002_inbox.py adds integrations, incoming_messages, studio_versions, studio_events and studio_jobs. The migration follows 001 and checks for existing tables. Downgrading removes the five new tables and their data.
- backend/evaluate_intake.py generates and evaluates fictional messages.
- frontend/src/discovery/Channels.tsx and Studio.tsx implement the connected inbox and editor. Inbox.tsx and intake.ts handle pasted messages.
- frontend/tests/intake.spec.ts runs two complete simulated cases.
- The seven root Markdown documents linked above, including this file, form the delivery notes.

## Modified files

- backend/app/database.py, main.py and routes/private.py register tables and routes, gate invitations, store design evidence, finalize reviewed snapshots and clear retained data.
- backend/.env.example and backend/env.example provide placeholders. backend/tests/test_private.py covers authorization, providers, proposals, migration and access controls.
- frontend/src/discovery/Hub.tsx, Library.tsx, Portal.tsx, hub.css and service.ts integrate navigation, client rendering, types and review. frontend/tests/entry.spec.ts exercises both approvals.
- frontend/src/pages/Galaxy.tsx and entry.css, frontend/public/galaxy.png and frontend/src/components/layout/Logo.tsx update the document orbit, stack and reveal.

## HTTP surface

Private POSTs require the existing session and X-BriefReady header except the existing client challenge flow, which uses a link and temporary grant. Paths below include the API prefix.

| Endpoint | Responsibility |
|---|---|
| POST /api/private/channels | list, connect, configure, sync, pause, pauseAll, resume, disconnect, sandbox, correct, delete |
| GET /api/oauth/gmail or /api/oauth/instagram | Consume one-time browser-bound state and exchange the code |
| GET and POST /api/webhooks/instagram or /api/webhooks/whatsapp | Subscription challenge and signed incoming text |
| POST /api/internal/tick | Bearer-protected recovery of one queued suggestion or one due connection |
| POST /api/private/studio | import, link, load, save, approve, release, cancel, reopen |
| POST /api/private/suggest and /api/private/suggestion | Start and read or discard a temporary suggestion. Tasks are analysis, concepts and revision |
| POST /api/private/directions | Synchronous consent-gated version of proposal generation |
| POST /api/private/client | challenge, verify, submit without client registration |
| POST /api/private/workspace | Existing workspace actions plus finalize. The old direct invite action was removed to enforce both approvals |

One saved form version is current. Editing an approved form requires revoking the link. Delivery is claimed atomically before the provider request. Unconfirmed outcomes are never automatically resent. Queued AI requests have one active slot per project, encrypted input, a single claim, visible status and a 15-minute result lifetime bounded by response expiry. A scheduler can recover queued jobs. Interrupted work requires a deliberate retry. Delivery itself runs in the approval request. There is no continuously running queue service.
