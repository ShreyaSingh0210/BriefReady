# BriefReady design studio

## From client request to design options

The original request determines the deliverable. The industry influences the content and visual treatment. A freelancer creating a project can enter any public industry name up to 60 characters, choose a suggestion, or leave the field blank. Project titles and industry names alone cannot switch on website templates.

| Client request | Client experience |
|---|---|
| Build a website for a marine salvage team | Website templates with proposed navigation, content sections and actions |
| Create a logo for a calibration laboratory | Theme boards with colour, lettering, geometric motifs and mood |
| Design packaging using our website as a reference | Theme boards |
| I need a logo and a website | Website templates |
| No website, just business cards | Theme boards |

The server uses local phrase rules in backend/app/design.py to detect website work, including redesigns, landing pages and online storefronts. It defaults to themes for unclear requests. The rules primarily cover English. Indirect, contradictory or multilingual requests may need clarification. The approved form stores designMode. The editor, client preview, verification response and saved conversation use the same mode. Older invitations derive the mode from the original request. Previously saved content is preserved. Review older drafts before reusing them.

## Personalization

Local drafts use the request and business description, text similarity and a library of visual treatments. These can share graphics and default copy across sectors. A freelancer can edit the focus, colours, typography, motif and section names or visual keywords.

For eligible projects, choose **Suggest designs with AI** and confirm permission. The existing model pipeline receives filtered text and the industry hint. Full proposal generation, the three-design action and individual refinement all use the same mode-specific instructions. The model can propose custom industry language, hex colours, typography, mood and section names. The industry examples are optional hints. Generated text and visual settings are validated and rendered as React elements and SVG. The app does not execute model-generated markup or fetch stock images. These are visual proposals, not finished websites or bespoke photographs.

External generation still requires a configured live provider and consent. For a connected project, only the original selected messages and industry hint can enter an explicitly approved brief proposal. Other messages and later replies stay out. No model is trained on client messages by this feature.

## Choices and delivery

Both modes support favourite, palette and typography preferences. Website templates add navigation and layout, plus desktop, tablet and mobile previews. Themes add mood and motif. The server rejects preferences that belong to the other mode. The freelancer reviews the draft and separately approves release. Saved responses follow the existing retention controls.

[Mobile theme preview](docs/screens/themes-mobile.png) · [Website template preview](docs/screens/designs.png) · [Integration details](FRONTEND_API_INTEGRATION.md)


## Guest workspace

Choose Continue as guest and create a workspace. Paste a request and choose Preview designs under Design directions. The industry and business name are optional. The guest can use a custom request even on a server with sample-only analysis. The business name is used for display in the browser. On a live server, Suggest designs with AI asks for permission before contacting the configured provider.

The guest can compare or edit three directions, combine preferences, copy the selection and explicitly append it to an existing draft. These are guest suggestions, with no client delivery or account storage. Changing the request clears the preview. Changing the industry clears existing selections. Refreshing, leaving or resetting the project discards guest work.
