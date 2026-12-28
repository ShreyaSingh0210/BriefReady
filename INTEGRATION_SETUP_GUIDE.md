# Integration setup

Deployment alone does not authorize a mailbox. No accounts have been connected by this change. Keep credentials in the server's secret store. Never use VITE variables for these secrets. Export integration settings into the running process environment. The example files contain placeholders.

## Guest access

Guest connections share a temporary browser session across tabs. Access expires after 30 minutes and expired data is removed on a subsequent request. Clear the guest inbox before leaving a shared browser. Guests cannot send through plugins. Gmail and Instagram require the same provider configuration as signed-in accounts. For WhatsApp in guest mode use exported chat text or screenshots.

## Gmail browser picker

Set VITE_GOOGLE_CLIENT_ID to the public Google web client ID at frontend build time and register the exact HTTPS website origin with Google. Never supply a client secret to Vite. Enable Gmail API, configure the support address and add every permitted tester in Testing mode. Rebuild after a configuration change. The browser picker works in guest and workspace Integrations independently of server sync.

The picker requests gmail.readonly. The browser asks Gmail for headers of up to ten matches and loads selected messages for plain text review. Authorization is held in memory for up to 30 minutes. Disconnect clears local access. Remove the grant in Google Account to revoke access. Text explicitly added to a request remains there after disconnection. Use a dedicated fictional message when checking live consent and selection.

## Optional Gmail server sync

1. Create a Google Cloud project and enable Gmail API. Configure the OAuth consent screen, authorized test accounts and web application client using [Google's web server flow](https://developers.google.com/identity/protocols/oauth2/web-server).
2. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI. The exact registered redirect must be the app's HTTPS origin plus /api/oauth/gmail. Use the existing same-origin frontend and API. Strip callback query strings from access logs.
3. From Integrations enable retention, choose an inbox label ID, sender filters, initial history and interval. Grant gmail.readonly. Only request gmail.send if individually approved replies are needed. Gmail mailbox OAuth is independent from verification-code delivery. Review [scope classifications and verification](https://developers.google.com/workspace/gmail/api/auth/scopes) before public access. Restricted access may require verification and security assessment. Free public approval cannot be guaranteed.
4. Test and sync checks the mailbox identity and reads [Gmail history](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.history/list). An expired cursor triggers a bounded rescan of up to seven days. New-only is the default. Only selected eligible incoming text is used for a project. The system excludes sent mail and attachment bodies. It does not reconstruct both sides of historical threads.

## Instagram

Use an eligible professional account and [Instagram API with Instagram Login](https://developers.facebook.com/docs/instagram/platform/instagram-api-with-instagram-login/). Register the origin plus /api/oauth/instagram. Configure INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET, INSTAGRAM_REDIRECT_URI and META_WEBHOOK_VERIFY_TOKEN. Register /api/webhooks/instagram for messages. The app requests instagram_business_basic and instagram_business_manage_messages and subscribes the account. Validate test roles, app review, messaging eligibility and the [Graph API version](https://developers.facebook.com/docs/graph-api/changelog/versions) before real use. The server conservatively rejects replies outside 24 hours. This integration receives new text events only. It cannot import personal account history.

## WhatsApp

For a controlled [Cloud API test number](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started), configure META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEST_ACCESS_TOKEN and WHATSAPP_WORKSPACE_ID. The last value is the internal authorized account ID, assigned by the operator. Configure the messages subscription with /api/webhooks/whatsapp. Other workspaces cannot claim this number. The client must provide a separate email for verification. Outgoing provider sends are disabled under the project's zero-spend policy. Review [Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing/) before considering any change. Manual sharing is available after both approvals. There is no personal WhatsApp scraping or automated onboarding for arbitrary numbers.

## Delivery and AI

Set GOOGLE_MAIL_URL only after configuring the existing backend/BriefReadyMail.gs verification relay and testing its one-use ticket against the correct deployment. Existing email alternatives use SMTP_HOST and related mail settings or BREVO_API_KEY with EMAIL_FROM. No mail service was provisioned. Leave ENABLE_APPROVED_SEND=0 for testing. Real provider sends require explicit operational enablement, a connected account and separate recipient-specific approval.

LLM_MODE=live with LLM_PROVIDER=cloud uses GROQ_API_KEY, CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. Model overrides are GROQ_MODEL and CLOUDFLARE_MODEL. Keep only confirmed free accounts. Demo mode uses local draft tools. Only request external suggestions with permission and sanitized input. Do not paste private platform messages into the manual path to evade the policy checks.


## Optional plugins and consent

Use **+ Add plugin** at the bottom of the freelancer Overview. Enable conversation retention in Settings before importing from a provider. The plugin page and Overview use a summary request that omits inbox message bodies. The inbox lists the most recent 150 stored messages. Opening a plugin inbox applies its channel filter. Imported messages are stored encrypted by BriefReady under the selected retention period. The AI provider receives no inbox access token.

Select one or more messages from a single conversation, up to 25 messages and 5,000 characters. Review the text, create the project, then open Conversation. On a live server choose **Approve selection and generate AI brief**. The server checks the approved text against the project original. Later linked messages stay outside this analysis. Review the proposed brief, questions and designs before applying them. Approval to send remains separate.

### Additional WhatsApp Business assignments

The optional WHATSAPP_BUSINESS_ACCOUNTS server secret is a JSON object keyed by the authorized workspace owner's account ID. Each entry contains phone_id and access_token strings. Only assign verified numbers subscribed to this app's signed webhook. Keep the Meta app secret and verification token configured. Reconnect after credential rotation. The original single test number settings remain available. The user can connect their assigned number, pause or disconnect it. This integration accepts incoming text only.

### Other platforms

Use **Incoming webhook** with a trusted service able to forward JSON. Copy the generated endpoint and one-time private key directly into the connector. Use HTTPS POST and the Authorization header with Bearer authentication. Never put the key in a URL. The dashboard reports Ready for messages until receipt. Disconnect and recreate to rotate credentials.

```json
{"external":"unique-message-id","thread":"conversation-id","sender":"client-id","text":"Please build a website for our studio.","subject":"Studio project"}
```

The subject is optional. The endpoint accepts up to 120 requests per ten minutes per connector. It does not fetch historical messages. No native Slack or Telegram authorization is provided.

### Without connecting a provider

Choose **Paste or upload chat** or **New project**. Use plain text, a .txt export, PNG, JPEG or WebP. The English Tesseract reader runs in a browser worker using bundled assets. Up to five files can be selected together. Review the extracted text, remove unrelated passages and choose **Add reviewed text**. Saving a project sends the resulting text to BriefReady. Images remain in the browser.
