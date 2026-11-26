# Test Plan

## Themes

`tests/unit/theme.test.ts` verifies pre-paint initialization, invalid/blocked storage, System changes, explicit overrides, cross-tab storage/removal and listener cleanup. `theme-contrast.test.ts` checks text/action/status/financial pairs at 4.5:1 and control/focus pairs at 3:1 in both palettes.

`tests/e2e/theme.spec.ts` verifies the bootstrap with React bundles blocked, hydration, radio keyboard use, live OS changes, reload/navigation/logout, another account, blocked storage and cross-tab changes while a drawer retains its draft/focus. It inspects public/authenticated routes at 320/390/768/1024/1440 px and compares financial DTOs and finalized snapshots before/after theme changes. Financial theme fixtures use a dedicated synthetic member/workspace to avoid password changes in the profile suite.

Set `LOTI_E2E_THEME=light|dark|system` to run existing browser journeys with an initial browser preference. `LOTI_CAPTURE_THEME_QA=1` writes optional captures to `artifacts/qa/dark-mode/verified/`. Continue using an explicit new `LOTI_E2E_DATABASE_URL=file:./data/e2e-refunds-<unique>.sqlite`; never target a real database. Profile password tests and older suites sharing `profile-qa` should run in separate disposable-server runs. Details and actual validation results: [35 — Dark Mode](35_DARK_MODE.md).

Email security extension: `auth-email.test.ts`, `auth-email-limits.test.ts`, updated invitation/concurrency suites and `email-templates.test.ts` cover native token lifecycles, rollback, pending membership, compatibility and shared quotas. Playwright `password-recovery` and `invitations` use a localhost provider stub, never bulk real email. See `31_AUTH_EMAIL_SECURITY_PLAN.md`. Separate production counts, authorized real deliveries and publication from local tests.

Frente 5: `public-signup.test.ts` covers strict validation, trusted origin, direct Better Auth signup rejection, transactional account/activation/personal-space creation, rollback after provisioning failure, duplicate generic responses, email delivery failure/retry, no access while pending and personal access after native verification. `signup.spec.ts` uses only an explicitly new `e2e-refunds-*.sqlite` database and the local fake email provider; it checks that a verification link does not auto-login another browser and captures 320/390/768/1440 layouts.

## Unit tests

At minimum cover:

### URL/platform

- detect HubBuy;
- detect Weidian;
- detect Taobao;
- detect 1688;
- detect Goofish;
- detect Shopee;
- detect Shein;
- unknown → other;
- canonicalization ignores known tracking/referral noise without changing original URL.

### Money

- BRL parsing where used;
- integer cents;
- formatting;
- null price behavior;
- subtotal;
- person total;
- purchase total.
- equal, percentage and fixed allocations; exact-cent closure, deterministic largest-remainder rounding, null/zero pricing and safe limits;
- personal share totals distinct from physical total/units/progress.

### Progress

Verify quantity weighting, e.g. one `added` row of quantity 3 counts as 3 units.

### Product categories

Examples:

- `Nike Vomero 18` → sneaker;
- `Adidas Campus` → sneaker;
- `Ultraboost 5` → sneaker;
- `Crocs Bottom` → clog;
- `WD Blue SN5000` → ssd_nvme;
- `SSD NVMe` → ssd_nvme;
- `Camiseta Uniqlo` → tshirt;
- unknown → generic;
- corrupt stored key → generic marker;
- all initial category keys, accent/case normalization and ordered NVMe/SATA matching.

## Integration tests

Use isolated in-memory databases through `@libsql/client` and Drizzle's libSQL dialect.

Cover:

- workspace membership;
- favorite owner permissions;
- collection owner permissions;
- only one active purchase;
- add-favorite snapshot behavior;
- editing favorite after snapshot;
- deleting favorite with purchase snapshot;
- active purchase collaborative edits;
- finalized purchase mutation rejection;
- collection deletion preserving favorites;
- quantity/price constraints.
- additive participant backfill for active and finalized purchases;
- atomic item + participant creation/update/removal, membership validation, global status, finalized immutability and concurrent finalization;
- legacy input compatibility and rejection of ambiguous mixed payloads.

### Personal workspace foundation

Use isolated libSQL databases to verify empty and populated migration, repeated migration, shared classification, preservation of IDs/references/invitations/preferences and `PRAGMA foreign_key_check`. Cover idempotent and concurrent `ensurePersonalWorkspace`, preference preservation/fallback, owner-only `getData`/favorite/collection access, personal participant validation, shared-only invitation guards, and rejection of personal-favorite/shared-purchase mixing before writes. The focused suites are `tests/integration/personal-workspaces.test.ts` and `tests/integration/personal-workspace-migration.test.ts`.

### Personal operational workflows

`tests/integration/personal-orders-workflow.test.ts` covers finalization to personal cost tracking, owner-only participant reads, personal HubBuy account creation, unit receipt, reservation/package listing, isolation from another user, and stale-context rejection without changing package state. Exercise the same operational routes at desktop and mobile widths in `tests/e2e/workspaces.spec.ts`; preserve the five destinations in the mobile island and access History/HubBuy accounts through Mais. Run `tests/e2e/packages.spec.ts` to guard shared package navigation while the island changes.

## E2E — Playwright

### E2E 01: Favorite lifecycle

`Login Gabriel → create favorite → find it → edit it`.

### E2E 02: Ownership

`Login Brunna → view Gabriel favorite → verify no supported edit/delete capability and server rejects attempted mutation`.

### E2E 03: Add to purchase

`Favorite → + Compra → change quantity/price → add → totals reflect values`.

### E2E 04: Collaborative ownership target

`Gabriel adds item for Brunna → purchase groups it under Brunna`.

### E2E 05: HubBuy operational flow

`pending item → mark added → progress changes → Pendentes filter removes it`.

### E2E 06: Finalization

`Finalize → appears in history → detail read-only → mutation rejected`.

### E2E 07: Adaptive Favorites cards

Open Favorites with each legacy preference. Verify that both values render the same card layout and that the card adapts to narrow and wide containers in both themes.

### E2E 08: Mobile navigation

At mobile viewport, verify rounded island navigates Favorites/Purchase/History and active destination changes.

### E2E 10: Purchase controls

Verify the draggable estimated-total carousel shows all, pending, and added values; favorite actions reflect active-purchase membership and reset after removal; desktop purchase actions are separate; and the floating plus appears only when the heading add action leaves the viewport.

### E2E 11: Purchase cost sharing

Create one R$ 300 physical item shared by three members; verify each sees R$ 100, the overall purchase remains R$ 300/one unit, all groups share one status, and deletion applies to everyone. Repeat with percentage and fixed-value allocations and test invalid closure/revision behavior. Follow the BRL examples and exact expected values in [the phased cost-sharing plan](20_PURCHASE_COST_SHARING_PLAN.md).

## Visual/responsive QA

Primary reference viewports:

- desktop: approximately `1440 × 900`;
- mobile: approximately `390 × 844`.

Also smoke-test:

- 320px narrow mobile;
- 768px tablet;
- 1024px laptop/tablet landscape.

Use the four approved mockups as structural visual references, not pixel-perfect generated-image snapshots. Their large operational product renders are superseded by small category markers.

Verify Cards AND List at every reference width. At 390/1440px inspect screenshots for text hierarchy and compact markers; ensure items contain no images, markers are decorative and purchase status is more prominent. Inspect read-only history and item detail markers too. Screenshots: `artifacts/qa/favorites-{cards,list}-{mobile,desktop}.png`, `purchase-{mobile,desktop}.png`, `history-{390,1440}.png`.

## Accessibility smoke checks

- tab navigation;
- focus visibility;
- dialogs trap/restore focus;
- labels/accessible names;
- sufficient contrast;
- touch target sizing;
- no color-only status.

## Required CI/local gate

The exact scripts may differ, but the repository must support one predictable quality gate equivalent to:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

Fix failures before declaring completion.

## E2E 09 — Login editorial scene and auth regression

`tests/e2e/login.spec.ts` covers four scenarios:

1. Split vs compact layouts at 320/390/768/1024/1440 px, form accessibility, local asset loading and no horizontal overflow.
2. Actual orbital displacement and upright orientation at each quadrant of every full revolution, including reverse motion.
3. Reduced motion: no login animations, balanced static scene and no focus-driven radius transition.
4. Keyboard focus, email/password visual states, invalid password, Enter, held-request loading, success redirect, session after reload, logout and protected-route denial.

Visual QA captures `artifacts/qa/login-{320,390,768,1024,1440}.png` and `login-reduced-motion.png`. Inspect desktop, tablet, mobile and reduced-motion screenshots against `design/mockups/login-orbital.png`. The complete suite currently has twelve Chromium scenarios. See `17_LOGIN_ORBITAL_MOTION.md`.

## Invitation coverage

`tests/integration/invitations.test.ts`: membership boundaries, token hashing, expiry/regeneration/revocation, credentials, rollback on injected membership failure, existing-account requirements, active workspace and persistent limits.

`tests/integration/invitation-concurrency.test.ts`: independent file-backed database connections exercising concurrent issuance, acceptance and acceptance/revocation.

`tests/unit/auth-redirect.test.ts`: only invitation paths may be login return destinations.

`tests/e2e/invitations.spec.ts`: generate/share UI, new mobile signup/session/reload, existing account and wrong-session switching, regeneration/revocation, unauthorized APIs, origin checks, external redirect denial and recovery after session failure. Screenshots under `artifacts/qa/group-{desktop,mobile}.png` and `invitation-mobile.png`.

`tests/integration/invitation-migration.test.ts` validates upgrade from the prior schema with existing users, membership, favorites and view preference, including repeat migration.

## Profile editing coverage

`tests/unit/profile-validation.test.ts` covers display-name boundaries/trim, strict payloads, password length without normalization, confirmation and immediate reuse.

`tests/integration/profile.test.ts` uses isolated libSQL and real Better Auth HTTP handlers to verify origin/session/membership guards, self-only name updates, unchanged other users, incorrect/reused passwords, current-session rotation, forced other-session revocation and old/new credential behavior.

`tests/e2e/profile.spec.ts` uses a dedicated disposable account created by the isolated E2E server. It covers name persistence and group visibility, password field visibility/cancel/focus, validation and current-password errors, other-session denial, old/new login, and responsive widths from 320 to 1440 pixels.

## Packages and costs extension coverage

Follow the scenario matrix in [the implementation plan](21_PACKAGES_AND_COSTS_PLAN.md#9-matriz-mínima-de-testes). Unit coverage exercises safe-cent fees, proportional largest-remainder allocation, unit distribution, participant weights, pending/zero/no-charge states and incomplete totals. Integration coverage exercises explicit old-purchase start, atomic finalization, idempotency, authorization, revision conflicts, quantity coverage, payment invalidation, close/reopen and migration from the prior schema. Playwright covers the fourth navigation destination, finalized purchase → costs, one and multiple packages, manual payment previews, group defaults, partial values and responsive layouts.

Use only isolated libSQL databases. Do not point local migration checks at `TURSO_DATABASE_URL` from `.env`; supply an explicit disposable `file:` target and never migrate production in this task.

## Product refunds

Run the pure calculation/parser fixtures, migration upgrade/repeat test from schema 0004, service integration matrix (eligibility, requested/received/voided, component caps, charge preservation, rollback and revision conflict), and Playwright refund flows at desktop/mobile widths. Use disposable databases only. Full command list and numerical fixture matrix: [23 — product refunds](23_PRODUCT_REFUNDS_PLAN.md#11-fixtures-numéricas-e-matriz-de-testes).

## HubBuy QC import

Use synthetic HubBuy JSON, generated valid image fixtures, disposable libSQL, mock DNS/HTTPS transport, decoder, clock and in-memory R2. Cover session/membership/manager ID, origin checks, cross-purchase IDs, strict limits/whitelist, primary/alternate-ID promotion, conservative matching, persistent quotas and two-connection claims. Exercise private/reserved/mapped IPs and DNS rebinding with an injected lookup; assert the transport connects to the validated IP and rejects redirects. Validate real JPEG/PNG/WebP decoding, spoofed MIME/magic, SVG, malformed/truncated/animated data, pixels, size, stream and timeout. Prove no R2 PUT happens before validation/reservation; retries are idempotent; fresh explicit confirmation restores only included tombstoned photos after cleanup, while stale manifests and late uploads cannot restore them; fallback denies pending/deleted/foreign IDs. Upgrade/repeat migration from the actual plan 23 schema and compare all existing finance, refund, payment and snapshot fields. Playwright uses only synthetic JSON/images and a mocked object store; no live HubBuy image URL, R2 bucket, `.env` database or production resource is used. The complete matrix is in [24 — HubBuy QC import](24_HUBBUY_QC_IMPORT_PLAN.md#11-matriz-mínima-de-testes).

### Shared cover and paginated viewer phases

Verify migration from QC V1 data preserves occurrences, sources, images, events and all cost/refund/snapshot rows; empty-schema and repeated migration also pass. Exercise cover initialization, manual revision checks, rematch repair, deletion fallback/clear and private preview tombstone recovery. Generate bounded EXIF-oriented WebP previews, verify no upscale/aspect ratio/output cap, and ensure preview failure leaves the original ready. Prove preview GET is session/member authorized, private with mandatory ETag revalidation on successful responses and no-store on errors, does not mint signed URLs or acquire the global transfer lock; batch presentation accepts at most 20 items and returns no more than three previews each. Gallery pages are limited to 12 and a directed image ID opens from later pages without loading full originals. Playwright covers viewer open/close focus, Escape, keyboard/touch navigation, source→private fallback→unavailable, cover/delete behavior, History read-only state and widths 320/390/768/1024/1440. Phase 3 additionally verifies the selected cover and up to three square private previews appear on desktop cost lines and mobile cost cards only, previews do not open the gallery, only “Ver mais” opens it, the viewer preserves the full source aspect ratio, cover/deletion fallback refresh the row, and no separate QC cost list or photos appear in History.

## HubBuy balance and mixed-payment extension

Incorrect-registration recovery adds `hubbuy-account-discard.test.ts`, `hubbuy-account-discard-migration.test.ts`, two independent-process discard races, and `hubbuy-account-discard.spec.ts`. Exercise chronological/remainder credits, empty/started reconciliation, confirmation/reason/revision/membership, exact CNY/BRL reversals, retained originals, rollback, denial after use/link, a forged audit marker without compensation, and upgrade from 0018. Browser fixtures touch only an explicitly selected disposable E2E database. Windows libSQL may hold file handles until the test worker exits; close connections in teardown and remove the dedicated `data/account-delete-races-*` directories after the runner exits, rather than letting cleanup obscure the financial assertions.

Account deletion adds dedicated service, upgrade and independent-process race suites in `tests/integration/hubbuy-account-deletion*.test.ts`, plus a Chromium journey in `tests/e2e/hubbuy-account-deletion.spec.ts`. Cover retained audit, zero-balance history, all account reference types, zero receipts, rollback, cross-workspace denial, retry, migration/trigger retention and races with refund/order/package/activation/reconciliation writers. Browser QA covers cancellation, required reason, lost-response retry, focus and 320/1440 px. On Windows, the existing E2E harness accepts `LOTI_E2E_PRODUCTION=1` to use an already-built local `.next` server instead of development manifests; always select a fresh `LOTI_E2E_DATABASE_URL=file:./data/e2e-refunds-<unique>.sqlite`. This flag performs no deployment.

Use only synthetic fixture values from [26 — HubBuy balance and mixed payments](26_HUBBUY_BALANCE_AND_MIXED_PAYMENTS_PLAN.md#8-fixtures-numéricas-e-matriz-de-aceite) and disposable local databases. Cover empty/repeated migrations, `foreign_key_check`, ledger triggers, idempotent operation replay/conflict, individual share closure, account projection reconciliation, FIFO and final-cent preservation, source/target capacity matrices, mixed PIX/card fee bases, member advances and partial settlement, refund offsets, legacy refund bridges, additional-order snapshots, payment confirmation immutability and same-account package sealing. Run concurrent operations through separate libSQL connections and prove that no balance or individual right becomes negative. Do not connect to a real HubBuy account or write real RAM/Elixir balances as fixtures.


## QC viewer performance

Follow `33_QC_VIEWER_PERFORMANCE_PLAN.md`. Unit tests cover bounded Blob LRU/TTL, four concurrent downloads, cover priority, shared-consumer cancellation, metadata batching/expiry, invalidation, late replies and user/workspace isolation. HTTP tests cover private 200, empty 304 and no-store errors. Service integration verifies authorization and rate limits before conditional responses, zero R2 GET for unchanged previews, integrity failures, original/additional targets, normalized duplicate denial and constant query count for 1/20 destinations.

The opt-in `qc-viewer-performance.spec.ts` uses a 26-product disposable fixture and localhost S3 with fixed 50 ms latency, without Playwright routing (which disables browser HTTP caching). Compare five cold/warm/reload rounds and counters/bytes, then verify 320/390/768/1024/1440 layouts. Set `LOTI_E2E_PRODUCTION=1`, `LOTI_E2E_QC_VIEWER=1` and a fresh `LOTI_E2E_DATABASE_URL=file:./data/e2e-refunds-<unique>.sqlite`. The test S3 endpoint is accepted only for that explicit local fixture, exact localhost origin/endpoint and fixture bucket; it fails closed on Vercel and remote databases. No real credentials or objects are used. Original source/fallback and History read-only remain covered by `hubbuy-qc.spec.ts`.
