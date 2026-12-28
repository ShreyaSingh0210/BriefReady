# BriefReady frontend architecture

The existing React, TypeScript, Vite and Zustand app uses two entry paths. A private invitation opens Portal directly. Other visits use the existing entry, account, guest and workspace flow. Both paths call FastAPI. No new framework or paid dependency was added.

## Workspace

Hub owns the authenticated account, selected project, unsaved notes and active panel. Overview uses workspace and inbox results for counts, actions, project search, connection status and items needing review. The navigation rail collapses on a desktop and becomes a drawer at 1050 pixels. The toolbar provides refresh, recent updates, profile and theme access.

Library keeps project, client, conversation, saved brief and design collections. New project supports connected messages, pasted-message review and direct manual entry. Channels groups incoming messages by server thread identifier and sends only selected message IDs. Imported projects start with a local draft. A separate confirmation on the Conversation tab enables AI analysis of the original selection only. The Overview plugin dock opens Integrations or Message review. ChatUpload and readChat provide a local review step for screenshots and text. The existing manual editor continues to use Zustand and the original evidence review, reply matching and checklist tools.

Within a project the seven sections are Overview, Conversation, Brief, Client questionnaire, Design concepts, Conversations and History. Studio stays mounted across sections and manages the form version, review and approval state. Fields edits typed questions. Panels contains the history timeline and design controls. Showcase renders safe previews. Portal handles verification and client rounds and is also the editor preview.

## Files in this upgrade

New frontend files under frontend/src/discovery are Overview.tsx, Fields.tsx, Panels.tsx, Showcase.tsx and product.css. New browser coverage is in frontend/tests/workflow.spec.ts. Screenshots live in docs/screens. This guide and the five linked documents are the new frontend handoff.

Modified frontend files are frontend/src/main.tsx, components/layout/Navbar.tsx and discovery/Hub.tsx, Library.tsx, Channels.tsx, Studio.tsx, Portal.tsx and service.ts under frontend/src. Test changes are frontend/playwright.config.ts, frontend/tests/intake.spec.ts and the local test-output exclusion in .gitignore.

Backend changes are backend/app/intake.py, synthesis.py, routes/channels.py, routes/private.py, routes/studio.py and backend/tests/test_private.py. The form fields use existing encrypted version bodies. This UI change introduces no further table migration. The preceding local integration work still requires migration 002 on a new server. Its file inventory is in [the integration architecture](AUTOMATED_CLIENT_INTAKE_ARCHITECTURE.md).

[Design system](UI_UX_DESIGN_SYSTEM.md) · [API map](FRONTEND_API_INTEGRATION.md) · [Client flow](CLIENT_FORM_WORKFLOW.md) · [Design studio](DESIGN_STUDIO_IMPLEMENTATION.md) · [Test report](FRONTEND_TEST_REPORT.md)
