# Order detail drawer

Scope: presentation and component layout only. No API, schema, authorization, financial or availability changes. No deployment or production migration.

## Structure and preserved behavior

- `Surface` offers an opt-in `fixedFooter` layout; `SurfaceFooter` portals controller-owned actions outside the content scroll area. Existing drawers retain their default layout.
- Order detail uses the Favorites lateral drawer, with one responsive implementation, fixed header/footer, safe areas and internal scrolling.
- Quantities (including cancelled units), package links, total/component costs, partial/paid status, participant avatars, account and origin consultation remain visible without accordions.
- Existing original/additional editors, payment-reset confirmation, refund request/receipt/correction/void, arrival/correction, package selection and nested QC viewer remain in their original controllers.
- Pending financial values stay partial/undefined. Unrecorded arrival stays distinct from a confirmed zero. No values are recalculated by the presentation.
- Gallery previews are bounded only when the caller opts in; the original full gallery remains available. No QC Phase 3 identity/cost imagery.
- Initial data uses shared structural skeletons. Valid data remains during background query fetching; action failures and retry remain local.

## Local browser QA

Prerequisite: the existing identified F3 synthetic fixture produced by `scripts/qa-orders-detail.ts` (which itself uses the documented Orders F2 fixture). The new runner checks its scenario marker, creates a unique `data/orders-transition-drawer-qa-<uuid>.sqlite` copy for each run, and explicitly migrates **only that disposable copy**. It disables external integrations and starts Next on `http://127.0.0.1:3162` with a dedicated build directory. It never migrates the source fixture. The successful-arrival case writes only to this disposable copy; repeated runs start from the original fixture again.

Run `npx playwright test --config playwright.order-drawer.config.ts`. Where the bundled Playwright browser is absent, use installed Edge by setting `LOTI_QA_BROWSER_CHANNEL=msedge`. On Windows use a valid local TEMP/TMP directory if the host sandbox's temporary path cannot be accessed by child processes.

For QA against the production compilation, first build with `LOTI_NEXT_DIR=.next-orders-transition-drawer-build`, an explicitly local synthetic `TURSO_DATABASE_URL`, empty `TURSO_AUTH_TOKEN`, and external integrations disabled. Then set `LOTI_QA_USE_BUILD=1` for the Playwright command. This avoids cold dev compilation affecting test timing. The runner still uses a fresh disposable database and never deploys the build.

The dedicated suite covers 360×800, 390×844, 430×932, 768×1024, 1366×768 and 1920×1080 in light and dark themes; fixed regions under scroll, last-section visibility, no horizontal overflow, two-column quantities, keyboard containment and return focus; available/linked/zero quantities; pending and partial states; long optional values and high/zero costs; existing origin/editor/arrival/package actions; gallery-only QC with 1/3/8 transport-fixture images and unavailable preview recovery; initial loading/retry, failed background revalidation, closed-tracking action protection, duplicate-submit prevention, arrival failure/recovery and successful synthetic arrival. Fixtures and mocked photos are test-only; no external requests or real order writes are required for these cases.

Screenshots: `artifacts/qa/order-drawer/after-{390,1366}-{light,dark}.png`, `after-bottom-390-{light,dark}.png` and `after-qc-{1,3,8}.png`. Earlier baseline: `artifacts/qa/drawer-audit/before-*.png` (captured during entry; not a settled animation comparison).

## Validation record

The repeat-submit browser case exposed two arrival submissions before React painted the disabled state. The individual arrival form now uses a synchronous ref guard, released in `finally`, and exposes `aria-busy`. Its command, server validation, idempotency and financial behavior remain unchanged.

Implementation files: `src/components/ui/surface.tsx`, `src/app/globals.css`, `src/components/orders/{orders-workspace.tsx,orders-workspace.css,orders-screen.tsx,order-detail-panel.tsx,order-detail-panel.css,order-item-actions.tsx}` and the opt-in gallery preview presentation in `src/components/qc/qc-components.tsx`. No source file was removed and no dependency was added. New QA files: `scripts/qa-order-drawer.ts`, `playwright.order-drawer.config.ts` and `tests/order-drawer/drawer.spec.ts`. The existing package E2E and foundation assertion were adapted for the modal detail drawer.

General regression run: 114 files passed, two concurrency files failed under the default 5-second test limit, and one file was skipped. Those two files passed when rerun alone with one worker and a 60-second test/hook allowance (15 tests). Combined result: all 709 executed unit/integration cases passed across the run and isolated recheck; seven cases remained explicitly skipped by the existing suite. No domain source was changed to accommodate those timeouts. Logs: `artifacts/tmp/drawer-implementation-tests.log` and `artifacts/tmp/drawer-concurrency-recheck.log`.

Final production compilation and TypeScript passed using the isolated build directory. Full lint passed, followed by a clean targeted lint of the final controller/tests. All 25 dedicated drawer Playwright cases passed against that final production build in Edge Chromium (50.4 seconds). The existing personal warehouse → package assembly → manual freight E2E also passed against the final build with a separate fresh disposable database (one case, 19.2 seconds including setup). Logs: `artifacts/tmp/drawer-current-build.log`, `artifacts/tmp/drawer-playwright.log` and `artifacts/tmp/drawer-package-flow.log`.

The shared Orders foundation regression also passed all 15 browser cases, including the three lateral-detail checks, preserved preparation-panel behavior, nested Escape handling, focus return and 320–1920 px layouts. Log: `artifacts/tmp/drawer-foundation.log`. Total browser validation: 41 passing cases across the dedicated drawer, existing package journey and foundation suites.

Visual inspection reviewed the desktop and mobile drawer, both themes, metadata/empty QC at the end of the scroll, and the compact eight-photo QC presentation. The header/footer remained fixed; the footer did not obscure the final section. Human acceptance is not inferred from automated results.

Limits: browser QA uses installed Edge Chromium, not physical mobile devices or Safari. QC photos are synthetic transport fixtures; real R2 credentials, remote downloads, production records and external provider availability are not exercised. No real credential, bucket, production migration or deployment was needed or performed. The earlier standalone screenshot harnesses outside this dedicated suite are not evidence of current visual acceptance.
