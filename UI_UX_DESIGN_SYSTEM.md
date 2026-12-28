# Workspace design system

The existing logo, Space Grotesk headings, Inter text and document animation remain in place. The signed-in shell uses the .product scope in frontend/src/discovery/product.css. Public forms use .clientForm and a separate light palette. The existing guest and login CSS stays available.

| Role | Night | Light |
|---|---|---|
| Background | #070B14 | #F2F6FC |
| Panel | #0D1422 | #FFFFFF |
| Elevated surface | #141E30 | #E7EFF9 |
| Primary action | #38BDF8 | #075AA2 |
| Text | #F8FAFC | #122039 |
| Supporting text | #A6B6CD | #52647E |
| Border | #243247 | #CDD9EA |

The accent highlights primary actions and active navigation. State is also identified by text, checks and numbered steps. Settings offers night, light and system preference on this browser. The navigation button can override the current choice. Layout uses flexible grids, an inbox list and detail view, a scrollable question list, native selects, checkboxes, radio buttons and dialog focus handling. Mobile panels stack and controls wrap. The client form uses a progress element plus numbered question rounds.

Use the existing panel, row, actions, primary and pair styles when extending a workspace tool. Keep accessible names on icon controls, preserve visible focus and avoid introducing animation for reduced-motion users. Custom mockup colours belong inside the preview and require visual contrast review.
