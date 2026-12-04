# Design System

## Themes — approved 20 October 2026

Loti supports Claro, Escuro and Sistema from Profile → Aparência. Light remains the default when no valid browser preference exists. The theme is stored per browser, not per account or workspace. Existing layouts, Geist, operational category markers, restrained orange accents and reduced-motion behavior remain unchanged.

Use semantic properties from `src/app/theme.css` in every new visual surface. Its dark palette uses warm neutral surfaces, readable secondary text and distinct financial/status colors; do not invert photos or duplicate component styles with theme conditionals. Brand text, text on orange controls, avatar backgrounds, destructive fills and destructive text have separate roles. The QC viewer keeps a locally dark image stage in both themes. Original editorial and QC image contents are unchanged. See [theme implementation](35_DARK_MODE.md).

## Direction

The visual direction is intentionally a combination of:

- **Bookmark App** — primary structural reference: navigation, tabs, collection organization, separation of content, clean density;
- **Clozy Cloud Platform Component** — interaction/component polish: smoother surfaces, spacing, rounded components, states and fluidity;
- **Visor Finance** — editorial illustration language only: soft 3D, friendly shapes, pastels and whitespace, used sparingly;
- **Loti palette** — warm, restrained identity with orange as interaction accent.

Do not build an enterprise admin dashboard. The result should feel like a clean consumer SaaS/bookmark tool.

See `design/REFERENCES.md` and `design/mockups/`.

## Critical mockup note

Approved mockups still show the temporary brand name **Importa**. Implementation must replace it with **Loti**. Do not alter the approved structural/layout intent because of this branding mismatch.

## Visual ratio

Prefer roughly:

- 80% neutral surfaces/text;
- 15% primary/brand interaction color;
- 5% semantic state color.

Orange is an interaction signal, not decoration.

## Canonical palette

| Semantic role | Base color | Notes |
|---|---|---|
| brand dark | `#1C0113` | logo/brand accents, strong contrast details |
| primary | `#F77014` | CTA, active navigation, selection, FAB |
| primary hover/pressed | `#E33C08` | hover/pressed |
| text primary | `#221D21` | main typography |
| text secondary | `#433D3D` | secondary copy |
| neutral source | `#B7AEA5` | derive subdued borders/tints, do not overuse as small text |
| danger | `#A30006` | destructive actions only |
| background | warm off-white | derive token, not pure decorative orange |
| surface | white / near-white | cards, sheets, island |

Use semantic CSS variables/tokens. Do not scatter raw hex values throughout components.

## Typography

- primary typeface: **Geist**;
- fallback: sensible system sans-serif stack;
- strong but not oversized titles;
- high legibility for prices and compact metadata.

## Iconography

Use **Lucide** consistently for primary UI. Category markers use the small internal SVG library with consistent neutral strokes and optical weight; no logos, gradients, detailed renders or category colors.

## Spacing scale

Base on 4px, primarily using:

`4, 8, 12, 16, 24, 32, 40, 48`

Typical card padding: 16–20px.

## Radius guidance

- inputs: ~10px;
- buttons: ~10px;
- cards: 14–16px;
- drawers: ~16px;
- dialogs: ~18px;
- pills/chips: full/pill radius.

The UI should feel soft but not childish.

## Surfaces

- warm light page background;
- white/near-white cards;
- subtle borders;
- very restrained shadows;
- generous separation between groups;
- no large gradients, glow or glossy glassmorphism.

## Favorites card

Favorites use a single compact card that responds to the available content width. The title, owner and platform share the identity area. Price and actions sit alongside it in wider containers and move below it in narrower containers. Existing view preferences are retained for compatibility.

## Favorite visual content

Do **not** use real product photos, listing thumbnails or large 3D renders in operational items; the current photo exception is the explicitly opened HubBuy QC gallery/viewer for validated `freePhotos`, with private previews for navigation and one selected original at a time. Operational items continue to use small functional category markers described in `07_PRODUCT_VISUALS.md`. A QC cover may appear on product cost lines/cards in Pacotes e custos only after the separate explicit Phase 3 authorization; do not prepare its layout ahead of that gate. The Favorites card uses a 36 px tile beside the title and metadata. Purchase/History markers are 20–24 px, quieter than the status control. Markers are decorative (`aria-hidden`) and product names carry semantics.

## Desktop Favorites

Use approved mockup `design/mockups/favorites-desktop.png` as structural reference:

- clean sidebar;
- integrated collections;
- title, search and filters;
- compact cards with aligned prices and actions;
- visible open-product and add-to-purchase actions;
- small neutral category markers; no large image area.

## Mobile Favorites

Use `design/mockups/favorites-mobile.png`:

- strong page title;
- `Todos / Meus`;
- a single scrollable row with `Todos` and `Meus`, followed by participant chips separated by a short divider. Each chip displays an avatar, a compact name, and the owner's total. Chips are 44 px tall on mobile and 42 px tall on desktop;
- below the row, show the active scope with the participant's full name and one count of the results matching the active criteria;
- search and filters;
- compact cards with price and actions below the title and metadata;
- rounded floating bottom navigation island;
- new-favorite action uses a floating plus button at the lower right.

## Desktop Active Purchase

Use `design/mockups/purchase-desktop.png`:

- purchase title/status;
- clear progress and an estimated-total carousel that can be dragged between all, pending, and added items;
- Todos/Pendentes/Adicionados;
- person summary strip;
- compact table/list grouped by person;
- small functional category markers;
- strong operational readability.

## Mobile Active Purchase

Use `design/mockups/purchase-mobile.png`:

- total carousel + progress high in hierarchy; totals can be swiped between all, pending, and added items;
- selectable `Todos / Pendentes / Adicionados` cards with a full selection fill that slides between options;
- horizontal/compact person summaries;
- item rows optimized for one-hand scanning;
- desktop purchase header with separate Edit/Finalize buttons and an Add Item action; show the floating plus only when the header action is outside the viewport;
- keep the three-dot options menu and always-visible floating plus on mobile;
- same floating bottom navigation island.

## Mobile navigation island

The final mobile navigation is **not** a full-width fixed bar. It is a floating rounded white/near-white island inspired by the user-provided reference image.

Properties:

- five destinations: Favoritos, Compra, Pacotes e custos, Contas HubBuy and Histórico;
- compact rounded container;
- one full-size selection fill slides between destinations;
- every destination shows its icon; only the active destination shows its short label;
- strong touch targets;
- slight separation/shadow/border from content;
- safe-area aware;
- no horizontal clipping at 320–390px widths.

Reference image: `design/references/mobile-nav-island-reference.png`.

## Microinteractions

Use restrained transitions (~150–250ms) for:

- hover/focus border emphasis;
- selected segmented controls;
- list/card toggle;
- drawer slide;
- checkbox/status change;
- toast feedback.

Respect `prefers-reduced-motion`.

## Feedback

Prefer contextual toasts rather than success pages:

- `Favorito salvo`;
- `Adicionado à compra`;
- `Alterações salvas`.

## Accessibility

- visible focus;
- native buttons/inputs;
- labels for fields;
- no status conveyed by color alone;
- adequate contrast;
- keyboard-accessible dialogs/sheets;
- comfortable touch targets on mobile.

## Login editorial direction and motion

Login is an editorial surface with an approved community-orbit composition: central orange Loti box, generic portraits and local pastel shopping/favorite objects. Richer illustration and ambient motion apply here while operational surfaces use small neutral functional category markers. Desktop is split; tablet/mobile use a compact simplified scene above the clean form.

Use three independent radii/durations, alternating direction and counterrotation to keep subjects upright. The implementation uses 44/72/108 s revolutions, short focus/submitting convergence and gentle float/breathing cycles. Avoid changing animation duration mid-loop. All animation stops for reduced motion, leaving balanced static positions. The scene is decorative and never blocks or delays authentication. Exact assets, layout, states and QA: [login specification](17_LOGIN_ORBITAL_MOTION.md).

## Meu grupo and invitation acceptance

Use operational Loti typography, colors, buttons and compact rows. Group lists are separated by thin borders. Invite generation uses the existing accessible Surface/Confirm components, with a readonly selectable link and copy/share feedback. The acceptance page uses a narrow responsive form with fixed invited email, explicit password help, confirmation, visibility toggle and inline announced errors. It has no editorial assets or third-party requests.

## Pacotes e custos — approved visual extension, 7 October 2026

The approved structure combines A (QuickSuite financial table) and B (shipment list), with C (Monefy input/financial summary) in existing drawers and D (Smart Split Bill compact expense/detail rows) on mobile. This extends the existing product design system: preserve Geist, warm light background, white surfaces, orange functional accent, quiet borders and category SVG markers. The reference screenshots are not Loti mockups or new asset dependencies.

Desktop separates cost-by-product tables from package lists. Drawers place a clear base/fee/total preview before payment confirmation. Mobile uses compact rows and contextual detail, rather than squeezing all cost columns into the viewport. Distinguish financial pending/paid states from manual package stages, and use text alongside color. In this approved extension, the floating navigation island has **five** destinations: Favorites, Purchase, Pacotes e custos, Contas HubBuy and History; use the short selected labels `Pacotes` and `Contas` and preserve touch targets and safe areas.

The earlier three-destination rule describes the original MVP; later approved extensions add Pacotes e custos and Contas HubBuy. Sources/images and boundaries: [approved reference sheet](design/PACKAGES_AND_COSTS_REFERENCES.md). Concrete layout and visual QA: [implementation plan, section 7](21_PACKAGES_AND_COSTS_PLAN.md#7-experiência-de-uso).

## Mobile surfaces

On mobile, creation/editing forms and long financial or item details use a contextual surface that fills the dynamic viewport. Keep a compact header, one scrollable content area, safe-area spacing and reachable actions; long forms may keep their action row sticky inside that scroll area. Brief confirmations remain compact dialogs. Desktop keeps the existing centered-dialog and side-sheet sizing. Preserve Escape, focus containment and return focus, while keeping the floating navigation island outside modal interaction.

## Order detail drawer — 26 November 2026

Individual order details reuse the Favorites side-sheet motion and the accessible `Surface` primitive. Opt into `fixedFooter` for a full-height flex layout: the header and footer remain outside the single scrollable `.surface-body`. `SurfaceFooter` presents actions in that footer through a portal while keeping their React controller, providers and mutation state intact. Nested surfaces have their own outlet. Existing surfaces do not opt in automatically.

Keep this reading order: compact category/name/optional variant/status identity; quantities and logistics; costs; order relationships; QC gallery. Quantities use one two-column surface, preserving unknown receipt versus confirmed zero. Cancelled units and linked packages remain visible. Show the warehouse subtotal and its product/China freight/payment-fee composition together, retaining partial and payment-confirmation states. Use existing participant avatars and place the origin consultation beside participant/account metadata.

Primary actions live only in the footer: permitted item editing and contextual arrival/package preparation. Correction and refund actions remain directly available beside the metadata, with their existing protections and confirmations. Remove the three basic-information accordions. Read-only package-item details retain their read-only behavior.

Use existing theme tokens, a 500 px maximum drawer width, 20 px desktop and 16 px mobile content padding, a two-column quantity grid and safe-area footer spacing. QC remains gallery-only: compact empty state, square previews, a bounded optional preview count and a `+N` gallery entry. Do not add operational photos to identity/cost cards. Reuse the existing viewer, loading, download and error handling.

Validation and reproducible local fixture setup: [order drawer QA](testing/ORDER_DETAIL_DRAWER.md).
