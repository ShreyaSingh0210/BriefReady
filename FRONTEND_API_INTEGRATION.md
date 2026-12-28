# Frontend and backend integration

The browser uses frontend/src/discovery/service.ts. Paths are relative to VITE_API_URL or /api. Private requests include credentials, JSON and the existing X-BriefReady header. Concurrent identical reads are coalesced, writes invalidate the pending-read map, requests have a 30-second browser timeout, and the overview cancels its connection check when unmounted. Unauthorized workspace responses prompt sign-in. No automatic retry is performed on releases or submissions.

| Request | UI and server behavior |
|---|---|
| POST /guest/designs | Stateless design suggestions for guest requests and optional industry, without cookies. Explicit consent and live mode required for provider calls. |
| POST /private/auth and /private/workspace | Authentication, workspace, server-backed settings, project list, notes, retained replies, deletion, final approval and sign-out |
| POST /private/channels | Provider configuration, identity, send capability, Gmail filters, sync controls, conversation list, classification correction and fictional inputs |
| GET /oauth/gmail and /oauth/instagram | Browser-bound official authorization callbacks |
| POST /private/studio | Selection, linking, content load, version save, approval, release, cancellation and reopening |
| POST /private/suggest and /private/suggestion | Enqueue, poll, review and discard a temporary AI proposal |
| POST /private/directions | Synchronous targeted question or design refinements on eligible projects |
| POST /private/client | Client email challenge, verification and one-use submission |
| GET /health and existing analysis routes | Existing manual analysis, evidence review and brief tools |

The server still owns OAuth credentials, verification, account isolation, form validation, delivery eligibility and model selection. It exposes a status and a reason when delivery is restricted. Approval does not declare an email delivered. The interface displays the job state the server provides. It cannot infer internal model progress or a fallback switch. An interrupted or failed request requires review before retry.

Guest, manual and fictional projects retain consent controls. Imported projects can request a queued analysis only after the owner confirms the original selection. The server compares approvedText against the stored request before queuing. The channels summary action omits message bodies. The existing Groq and Cloudflare sequence stays on the server. Scope review for real connected messages is outstanding. See [provider setup](INTEGRATION_SETUP_GUIDE.md) for secrets, redirect URIs, test accounts, verification mail, deployment and approval requirements.
