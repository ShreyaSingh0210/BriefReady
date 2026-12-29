# New Project

The React and TypeScript frontend uses Vite and Zustand. Library renders the four workspace destinations. Hub holds the current page in React state. Overview and Clients still open existing projects. The Overview shortcut opens New Project with Plugins expanded. Gmail and Webhook are separate views of Channels. GuestPlugins shares RequestTools with Hub. The existing invite and guest links still enter their original portals.

## Request paths

* Signed-in users enter text, then supply the title, client and email required by the workspace create action. Hub reloads the account and opens the returned project ID in HomePage. Analysis still requires an explicit click. Guest users can analyze directly. ChatUpload adds reviewed local OCR or text to the same input.
* GmailPicker obtains browser authorization, searches message metadata and fetches selected bodies for review. Using reviewed text returns to the composer. Leaving the picker clears its temporary connection. AutoInbox separately supports selected-email analysis and opt-in polling. It checks eligibility through intake-check, calls the same analyze function as RequestInput and calls generate-questions for a draft. This existing path prepares questions before explicit form approval. Sending requires separate approval and permission.
* Channels uses the existing private channels and guest-channels APIs for connection management, inbox selection and imports. Webhook setup and incoming request verification remain in the backend. A workspace inbox selection can create or update a project using the existing channel actions.

## Review and storage

The shared services/api.ts client calls health, analyze, review, generate-brief, process-reply and apply-updates. The backend orchestrator uses the extractor and gap analyst. The reply matcher handles follow-ups. HomePage retains analysis review, edits and draft comparison.

The discovery service handles authenticated workspace commands. The private route stores encrypted request text with owner, project ID and revision. Studio and QuestionEditor load and edit forms, approve drafts and authorize delivery. Portal collects responses through an invitation. GuestForms retains separate temporary guest links. Workspace refresh retrieves responses for review and final brief approval. No schema, provider, agent, token or retention changes are required.
