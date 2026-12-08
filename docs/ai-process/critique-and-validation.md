# AI Output Critique, Verification & Course-Correction Log

This log documents **how AI-generated plans, assumptions, architecture proposals, and code were critically evaluated** throughout the project — including verified assumptions, rejected shortcuts, caught bugs/hallucinations, and sanity checks.

---

## Summary Table

| ID | Phase | Category | What Was Checked / Challenged | Outcome |
|---|---|---|---|---|
| **CV-001** | M0 | Scope / Planning | Initial AI plan assumed 24h full build with unspecified stack | **Course-corrected:** Constrained to 8h max, locked to NestJS + Angular + Zard UI, shifted focus to frontend architecture & schema-driven extensibility. |
| **CV-002** | M0 | Hallucination Check | Zard UI (`@ngzard/ui`) CLI & Tailwind compatibility | **Verified before coding:** Checked live docs instead of guessing Angular/Tailwind CLI flags — confirmed `@ngzard/ui` targets Angular 19+ and Tailwind v4 via `.postcssrc.json` and copy-paste components under `src/app/shared/components`. |
| **CV-003** | M0 | Environment Risk | SQLite driver assumption on Windows + Node v25.7.0 | **Flagged upfront:** Avoided blindly adding `better-sqlite3` (frequent node-gyp compile failures on Windows/bleeding-edge Node). Will test built-in `node:sqlite` before committing to DB driver in ADR-001. |
| **CV-004** | M1 | Schema / Data Verification | Assumed USGS `properties.alert` could drive severity mapping | **Caught via live payload check:** Real USGS feed (`usgs-sample.json`) returns `alert: null` for most M4.5–M5.0 quakes and uses `[lng, lat, depth]` GeoJSON order. Designed severity mapping around `mag` + `tsunami` + optional `alert` override. |
| **CV-005** | M1 | Empirical Runtime Check | Tested `node:sqlite` before committing to ADR-001 | **Verified:** `DatabaseSync` executed DDL/DML/queries cleanly on Node v25.7.0 with zero native build dependencies (`preflight-check.cjs`). |
| **CV-006** | M3 | Package / CLI Verification | Tested `@ngzard/ui` CLI before scaffolding Angular UI | **Caught deprecation:** `@ngzard/ui@1.0.0-beta.31` emitted deprecation warning. Switched to official `zard-cli@latest` (`--no-interactive`) and verified exact generated component APIs before coding. |
| **CV-007** | M3 | Dependency Hygiene | Initial web install added `lucide-angular`, then `zard-cli` installed `@ng-icons/lucide` | **Removed duplicate/deprecated dep:** Uninstalled deprecated `lucide-angular` and standardized all icons on `@ng-icons/lucide` to keep bundle lean. |
| **CV-008** | M3 | Anti-Hallucination Check | Verified generated Zard UI variant types before authoring templates | **Caught API mismatch:** Web search snippet showed `zType="primary"` on `<z-button>`, but actual generated `button.variants.ts` only accepts `'default' \| 'destructive' \| 'outline' \| 'secondary' \| 'ghost' \| 'link'`. Reading generated files prevented broken styles/TS errors. |
| **CV-009** | M4 | Security Audit (SSRF) | Audited `validateSafeWebhookUrl` for IPv6 / IPv4-mapped bypasses | **Caught gap & hardened:** Initial validator only checked IPv4 RFC1918 ranges and missed `[::1]`, `[fe80::1]`, `[fc00::1]`, and `[::ffff:127.0.0.1]`. Added `isPrivateOrMappedIpv6` and 4 regression tests. |
| **CV-010** | M4 | Data Integrity Audit | Audited `RulesService` & `AdminController` input validation | **Caught 2 shortcuts:** (1) `createRule` accepted nonexistent `channelIds` that silently failed later during dispatch; (2) `/api/admin/events/simulate` did not validate `category`/`severity` enums. Fixed both and added regression test. |
| **CV-011** | M4 | Performance / Bundle Audit | Initial Angular build exceeded 500 kB budget (539.34 kB warning) | **Fixed via `@defer`:** Deferred `AdminViewComponent`, `ChannelsViewComponent`, `InboxViewComponent`, and `EventsFeedComponent`, bringing initial bundle down to **498.69 kB** with zero warnings. |
| **CV-012** | M4 | UX Safety Audit | Audited destructive buttons in Rules & Channels views | **Caught missing safeguard:** Delete buttons executed immediately on 1 click. Replaced with inline 2-step `Cancel / Confirm Delete` safeguard to prevent accidental data loss. |
| **CV-013** | M5 | Runtime Build Sanity Check | Booted compiled `apps/api/dist/main.js` for E2E verification | **Caught broken build output path:** `tsconfig.json` included `test/**/*`, causing `tsc` to emit `dist/src/main.js` instead of `dist/main.js`. Added dedicated `tsconfig.build.json` (`rootDir: "./src"`). |
| **CV-014** | M5 | Runtime NestJS DI Crash | Started real `NestFactory.create(AppModule)` | **Caught DI crash missed by unit tests:** `SqliteService(customDbPath?: string)` lacked `@Optional() @Inject(SQLITE_DB_PATH)`, crashing NestJS DI with `UnknownDependenciesException`. Fixed and added `app-di.spec.ts` bootstrap regression test. |
| **CV-015** | M5 | Live Browser DevTools Audit | Inspected live app in Chrome DevTools @ 1440×900 | **Caught real a11y & layout polish issues:** 3 filter controls lacked `id`/`name`, `z-switch` controls used generic `"toggle switch"` screen-reader names, and minor card button baseline / grammar polish. Fixed all 4 items. |
| **CV-016** | Post-M5 | Human UX & Design Critique | Candidate rejected initial UI as "too generic AI-generated" | **Full operational UX overhaul:** Benchmarked Better Stack, Datadog Monitors, Grafana Alerting & Linear; replaced card grids, top tabs, and prototype copy with a Left Sidebar Rail, Dual Theme (Dark default + Light toggle), hairline list rows, Inter + JetBrains Mono typography, and auto-updating Slide-Over Drawers. Added `color-scheme` after browser audit spotted light native scrollbars/checkboxes in dark mode. |
| **CV-017** | Post-M5 | Shared Contracts Audit | Audited `apps/api` vs `apps/web` for duplicated types & DTOs | **Consolidated into `@world-alert/shared`:** Extracted mirrored domain models, API DTOs, and enum type guards into `packages/shared` (dual CJS/ESM build) instead of risky TS path aliases across `rootDir` boundaries. Also caught & removed stray `"world-alert-platform": "file:../.."` entry in `apps/web/package.json`. |
| **CV-018** | Post-M5 | Dev Runner Verification | Human tested `npm run dev:api` locally and hit startup failure | **Caught `tsx`/esbuild incompatibility with NestJS decorators:** `tsx` does not support `emitDecoratorMetadata` and errored on `@Inject` parameter decorators (missed earlier because E2E ran `node dist/main.js`). Replaced `tsx` with `@nestjs/cli` (`nest start --watch`) + `nest-cli.json`, and verified live HTTP responses directly via `npm run dev:api`. |
| **CV-019** | Post-M5 | Visual / Component Audit | Human spotted vertical misalignment between `CRITICAL` and `SENT` badges in Inbox | **Standardized reusable badges:** `<app-severity-badge>` had default `display: inline` host while `SENT` was an ad-hoc `<span>`. Built `<app-badge>` (wrapping Zard `ZardBadgeComponent` with fixed `h-5` + `inline-flex items-center` host) and `<app-delivery-status-badge>`, replaced all ad-hoc badges across 5 views, and added Karma regression test. |
| **CV-020** | Post-M5 | Component Library Audit | Migrated raw inputs/selects/checkboxes/tables to Zard UI (`z-select`, `z-input`, `z-checkbox`, `z-textarea`, `z-table`) | **Caught 3 CDK/Zard traps via source inspection:** (1) `z-select` CDK Overlay renders behind `<dialog>.showModal()` top layer → replaced with CDK-compatible `AppSlideOverComponent` (`z-50` under `.cdk-overlay-container` `z-1000`); (2) imported missing `@angular/cdk/overlay-prebuilt.css`; (3) `z-select` rejects empty string `''` → mapped Metric Filter `"None"` to `'none'` sentinel. |
| **CV-021** | Post-M5 | Component Standardization | Human directed replacing custom slide-over wrapper with Zard UI's `dialog` | **Adopted `z-dialog`:** Installed `zard-cli` `dialog`, replaced custom `slide-over.component.ts` across all 4 modal flows (Rule Builder, Channel Configurator, Test Delivery Output, Admin Payload Inspector) using declarative `<z-dialog [(zVisible)]>` with CDK FocusTrap and native CDK stacking compatibility with `<z-select>`. |
| **CV-022** | Post-M5 | Full-Stack Code Review | Audited entire backend & frontend for duplication, dead code, and abstraction leaks | **Simplified both apps:** Consolidated 3 duplicated SQL row mappers, removed hardcoded `slack`/`webhook` ternary in `ChannelsService.sendTestNotification`, extracted adapter validation & suppressed-delivery helpers, deleted unused `shared/components/card/`, and introduced reusable `AppSegmentedControlComponent`, `AppConfirmDeleteComponent`, `ui-helpers.ts`, and `AlertApiService.buildFilterParams()`. |

---

## Detailed Entries

### CV-001 — Challenging the Initial 24-Hour Generic Plan
- **Phase:** Milestone 0 (Planning)
- **Context:** The first AI plan mirrored the prompt's 24-hour suggestion with generic stack options and balanced backend/frontend effort.
- **Challenge:** Spending 24 hours across an unfamiliar stack or building a heavy backend would reduce my ability to review generated code deeply and leave less time for polish and verification.
- **Action Taken:** Re-scoped to **8 hours max**, committed to **TypeScript / NestJS / Angular / Tailwind CSS / Zard UI**, and moved core architectural proof into the frontend (schema-driven channel forms, dry-run rule preview, visual Email & Slack Block Kit inbox) while keeping the backend lean and strictly tested.

### CV-002 — Pre-Flight Verification of Zard UI Setup (Anti-Hallucination Check)
- **Phase:** Milestone 0 (Environment & Tooling Check)
- **Context:** Zard UI is a relatively young Angular ecosystem library (`shadcn/ui` style) where LLM training data can easily mix up package names, Tailwind v3 vs v4 config, or CLI flags.
- **Verification:** Ran a live documentation check prior to planning Angular scaffolding.
- **Findings:** Confirmed package name (`@ngzard/ui` / `zard-cli`), Angular 19+ requirement, Tailwind v4 PostCSS integration, and local component generation paths.
- **Action Taken:** Recorded version compatibility as a tracked risk in `docs/00-plan-of-attack.md`; will run actual CLI smoke test in Milestone 3 and log any friction or manual patches here.

### CV-003 — Environment Check: Node v25.7.0 on Windows & SQLite Driver Risk
- **Phase:** Milestone 0 (Environment Check)
- **Context:** Local machine runs `Node v25.7.0` on Windows 11. Standard NestJS tutorials often default to `better-sqlite3` or Dockerized Postgres.
- **Challenge:** Requiring Docker adds friction for reviewers, while `better-sqlite3` frequently fails native compilation on Windows with odd-numbered Node releases (v25) when prebuilt binaries aren't published yet.
- **Action Taken:** Deferred driver selection to Milestone 1 (`ADR-001`) pending a quick runtime verification of Node 25's built-in `node:sqlite` module.

### CV-004 — Inspecting Real USGS GeoJSON Payload Before Designing the Normalizer
- **Phase:** Milestone 1 (Architecture & ADR-002)
- **Context:** When integrating external APIs, AI assistants commonly assume fields like `properties.alert` (`green`/`yellow`/`orange`/`red`) are always populated, or accidentally treat `geometry.coordinates` as `[lat, lng]`.
- **Verification:** Executed `docs/ai-process/scratch/preflight-check.cjs` against `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson` and saved 3 real features to `docs/ai-process/scratch/usgs-sample.json`.
- **Findings:**
  1. All 3 recent real earthquakes (M4.7, M4.9, M5.0) had `properties.alert: null`, `felt: null`, `cdi: null`, `mmi: null`.
  2. `properties.mag`, `properties.place`, `properties.time`, `properties.tsunami`, `properties.sig`, and `id` were reliably populated.
  3. `geometry.coordinates` follows GeoJSON standard `[longitude, latitude, depthKm]`.
- **Action Taken:** Codified `mag` + `tsunami` + optional `alert` override in `ADR-002` so severity classification never collapses to `low`/`null` on real USGS events.

### CV-005 — Empirical Verification of `node:sqlite` on Windows + Node v25.7.0
- **Phase:** Milestone 1 (ADR-001)
- **Context:** Needed to confirm whether Node's built-in `node:sqlite` works out-of-the-box without experimental flags or native compilation on Windows.
- **Verification:** Ran `DatabaseSync(':memory:')` DDL + insert + select via `docs/ai-process/scratch/preflight-check.cjs`.
- **Findings:** Passed with exit code 0 and zero extra packages.
- **Action Taken:** Formalized `node:sqlite` behind repository interfaces in `ADR-001`.

### CV-006 — Deprecated `@ngzard/ui` Package Caught via CLI Check
- **Phase:** Milestone 3 (Angular + Zard UI Scaffolding)
- **Context:** Initial web search references mentioned both `@ngzard/ui` and `zard-cli`.
- **Verification:** Ran `npx @ngzard/ui@latest --help` before modifying the project.
- **Findings:** npm returned `npm warn deprecated @ngzard/ui@1.0.0-beta.31: Package no longer supported`. Testing `npx zard-cli@latest --help` confirmed `zard-cli` is the active CLI and supports `--no-interactive`.
- **Action Taken:** Initialized `apps/web` with `zard-cli@latest init` and added 8 real components (`button`, `badge`, `card`, `input`, `input-group`, `switch`, `alert`, `empty`).

### CV-007 — Eliminating Redundant Icon Dependency (`lucide-angular`)
- **Phase:** Milestone 3 (Frontend Cleanup)
- **Context:** `lucide-angular` was installed upfront alongside Tailwind v4, but `zard-cli init` wired `@ng-icons/core` + `@ng-icons/lucide`, and npm warned `lucide-angular@1.0.0` was deprecated.
- **Action Taken:** Uninstalled `lucide-angular`, standardized all icons on `@ng-icons/lucide`, and removed unused starter files (`app.component.html`, `app.component.css`, unused `KeyValuePipe`).

### CV-008 — Catching Stale Documentation Example (`zType="primary"`)
- **Phase:** Milestone 3 (Component Integration)
- **Context:** Search snippets for Zard UI demonstrated `<z-button zType="primary">`.
- **Verification:** Read the actual generated `apps/web/src/app/shared/components/button/button.variants.ts` before writing any Angular templates.
- **Findings:** The real generated CVA variants are `'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'` — `'primary'` does not exist and would have failed Angular strict template type-checking.
- **Action Taken:** Used verified variant types across all templates; production `ng build` succeeded with zero TypeScript errors.

### CV-009 — Hardening Webhook SSRF Protection Against IPv6 & IPv4-Mapped Bypass
- **Phase:** Milestone 4 (Security Audit)
- **Context:** Reviewed `apps/api/src/common/utils/url-safety.util.ts` for SSRF edge cases.
- **Finding:** The initial implementation blocked IPv4 private/loopback ranges (`10.x`, `127.x`, `169.254.x`, `192.168.x`) and `localhost`, but allowed bracketed IPv6 loopback (`https://[::1]/hook`), link-local (`https://[fe80::1]/hook`), unique-local (`https://[fc00::1]/hook`), and IPv4-mapped IPv6 (`https://[::ffff:127.0.0.1]/hook`).
- **Action Taken:** Added `isPrivateOrMappedIpv6()` check and expanded `channel-adapters.spec.ts` with regression assertions for all 4 bypass patterns.

### CV-010 — Fixing Missing Referential & Enum Validation Shortcuts
- **Phase:** Milestone 4 (Backend Integrity Audit)
- **Context:** Manually audited NestJS service and controller boundaries for silent failure modes.
- **Findings:**
  1. `RulesService.createRule` / `updateRule` checked `channelIds.length > 0` without verifying those IDs actually existed in `user_channels` — invalid IDs would be stored and silently skipped during dispatch.
  2. `AdminController.simulateEvent` validated `title` and `summary` but did not validate `category` or `severity` enum values, allowing corrupt values into SQLite.
- **Action Taken:** Added SQL existence validation for `channelIds` in `RulesService`, strict enum validation in `AdminController.simulateEvent`, and a regression test in `pipeline.integration.spec.ts`.

### CV-011 — Resolving Angular Initial Bundle Budget Warning via `@defer`
- **Phase:** Milestone 4 (Frontend Performance Audit)
- **Context:** Production `ng build` flagged `Initial total: 539.34 kB` (39.34 kB over the 500 kB initial bundle warning budget) because all user tabs and the Admin Operations Dashboard were eagerly imported into `main.js`.
- **Action Taken:** Wrapped `AdminViewComponent`, `ChannelsViewComponent`, `InboxViewComponent`, and `EventsFeedComponent` in Angular 19 `@defer` blocks with placeholders. Initial bundle dropped to **498.69 kB** (0 warnings), with 4 clean lazy chunks.

### CV-012 — Adding 2-Step Confirmation to Destructive Actions
- **Phase:** Milestone 4 (Frontend UX Audit)
- **Context:** Clicking "Delete" on an Alert Rule or Notification Channel triggered immediate deletion with no confirmation step.
- **Action Taken:** Added inline two-step `Cancel / Confirm Delete` controls in both `RulesViewComponent` and `ChannelsViewComponent`.

### CV-013 — Broken Production Entrypoint Path (`dist/src/main.js` vs `dist/main.js`)
- **Phase:** Milestone 5 (Live Runtime Smoke Test)
- **Context:** Despite `tsc` succeeding and 17/17 Jest tests passing, running `npm --prefix apps/api run start` (`node dist/main.js`) threw `MODULE_NOT_FOUND`.
- **Root Cause:** `apps/api/tsconfig.json` included both `src/**/*` and `test/**/*`, so TypeScript preserved directory roots and emitted `dist/src/main.js`.
- **Action Taken:** Created `apps/api/tsconfig.build.json` (`rootDir: "./src"`, excluding tests) and updated `apps/api/package.json` `build` script.

### CV-014 — NestJS DI Crash Missed by Direct-Instantiation Integration Tests
- **Phase:** Milestone 5 (Live Runtime Smoke Test)
- **Context:** Starting the compiled NestJS server threw `UnknownDependenciesException: Nest can't resolve dependencies of the SqliteService (?)`.
- **Root Cause:** Our Jest integration test instantiated `new SqliteService(':memory:')` directly without NestJS DI, masking the missing `@Optional() @Inject(SQLITE_DB_PATH)` decorator on the constructor parameter.
- **Action Taken:** Added `@Optional() @Inject(SQLITE_DB_PATH)` to `SqliteService`, verified live server startup on port 3000, and added `apps/api/test/app-di.spec.ts` using `Test.createTestingModule({ imports: [AppModule] })` so DI regressions fail `npm test`.

### CV-015 — Live Chrome DevTools E2E Verification & Accessibility Fixes
- **Phase:** Milestone 5 (Live Browser E2E Verification)
- **Context:** Tested all 5 end-to-end user & admin workflows in Chrome (`1440x900`) against the live NestJS API (`98/98` requests `200`/`201`/`304`, `0` app console errors) and captured screenshots (`docs/ai-process/screenshots/01-*.png` through `05-*.png`).
- **Findings Caught by DevTools:**
  1. 3 filter controls (`rules-search-input`, `admin-status-filter`, `admin-channel-filter`) were flagged for missing `id`/`name` attributes.
  2. `<z-switch>` elements fell back to generic `"toggle switch"` accessible labels instead of contextual names.
  3. Channel type cards had slightly misaligned bottom buttons due to 1-line vs 2-line descriptions, and `"natural disasters reaches"` had a plural verb agreement typo.
- **Action Taken:** Fixed all `id`/`name` attributes, added `<span class="sr-only">` contextual labels inside every `<z-switch>`, aligned channel card heights, and fixed rule summary grammar.

### CV-016 — Rejecting Generic "AI Template" UI & Executing a High-Craft Operational Redesign
- **Phase:** Post-M5 UX & Visual Polish
- **Challenge Raised by Human Reviewer:** After inspecting the initial implementation, the UI felt unmistakably "generic AI-generated" — uniform white cards on `bg-slate-50`, noisy badge soup, top-bar tabs with a floating role pill, centered modal clipping footer actions below the fold, and prototype/developer copy (`Alerting MVP`, `x-demo-role: admin`, `Schema fields: 4`) leaking into product headings.
- **Benchmarking:** Analyzed real-world alerting & incident platforms (**Better Stack**, **Datadog Monitors**, **Grafana Alerting**, **Linear**) and identified key patterns: left sidebar workspace rail, scannable hairline list rows with severity accent bars, modular natural-language rule formulas, auto-updating live dry-run previews, and right-side slide-over drawers with sticky footers.
- **Redesign Executed:**
  1. Introduced **Inter + JetBrains Mono** (`tabular-nums`) and refined dual-theme design tokens (Mission Control Dark default + Light theme toggle persisted in `localStorage`).
  2. Replaced the top-bar layout with a responsive **Left Sidebar Workspace Rail** (`Monitoring`, `Integrations`, `Operations`, live pipeline status footer).
  3. Replaced card grids with compact hairline-divided lists, compact channel icon clusters, and right-side native `<dialog>` Slide-Over Drawers with sticky headers/footers.
  4. Added debounced auto-updating dry-run preview in the Rule Builder and moved Channels test output into a dedicated slide-over drawer (eliminating toast overlap).
  5. Added `color-scheme: dark` / `color-scheme: light` after live Chrome verification caught light native checkbox/scrollbar chrome in dark mode, and deferred `RulesViewComponent` to drop the initial production bundle to **447.02 kB** (0 warnings).

### CV-017 — Consolidating Shared Domain Models & API Contracts into `@world-alert/shared`
- **Phase:** Post-M5 Refactoring
- **Context:** Auditing `apps/api` and `apps/web` revealed near-identical type definitions (`domain.types.ts` vs `alert.models.ts`), duplicated request/response DTOs (`CreateAlertRuleDto`, `SimulateEventDto`, `RulePreviewResponse`, `AdminOverview`), and duplicated enum validation Sets across `RulesService` and `AdminController`.
- **Technical Pitfall Avoided:** Pointing TypeScript `paths` directly to `../../packages/shared/src` would have broken NestJS's `rootDir: "./src"` (`TS6059`) and re-introduced the `dist/src/main.js` entrypoint bug from `CV-013`, while enabling root npm workspaces risked hoisting conflicts between NestJS 11 / TS 5.8 and Angular 19 / TS 5.7.
- **Action Taken:** Created `packages/shared` (`@world-alert/shared`) with clean dual CJS/ESM + declaration builds linked via `file:../../packages/shared`, deleted both duplicated model directories, removed an accidental `"world-alert-platform": "file:../.."` dependency in `apps/web/package.json`, and verified all backend Jest (18/18) and frontend Karma (4/4) tests plus production builds pass cleanly.

### CV-018 — Fixing Broken `npm run dev:api` (`tsx` / esbuild Incompatibility with NestJS Decorators)
- **Phase:** Post-M5 Local Developer Verification
- **Context:** When running `npm run dev:api` (`tsx watch src/main.ts`) locally, startup crashed immediately with `TransformError: Parameter decorators only work when experimental decorators are enabled` in `channel-registry.service.ts`.
- **Root Cause:** `tsx` transpiles with `esbuild`, which does not support TypeScript's `emitDecoratorMetadata` (`design:paramtypes`) required by NestJS dependency injection. Earlier live browser verification booted the `tsc`-compiled `dist/main.js`, leaving the `start:dev` script untested.
- **Action Taken:** Uninstalled `tsx`, installed `@nestjs/cli`, added `apps/api/nest-cli.json` wired to `tsconfig.build.json`, switched `start:dev` to `nest start --watch`, and verified `npm run dev:api` directly with live HTTP checks (`[200, 200, 403, 200]`).

### CV-019 — Fixing Angular Host Element Badge Misalignment & Eliminating Ad-Hoc Badge Markup
- **Phase:** Post-M5 Visual Polish
- **Context:** Human visual inspection of the Notification Inbox header caught `CRITICAL` (`<app-severity-badge>`) sitting lower than the adjacent `SENT` badge.
- **Root Cause:** Angular custom element hosts default to `display: inline`, causing `<app-severity-badge>` to baseline-align differently from a sibling `<span class="inline-flex ...">`, while ad-hoc status pills across views duplicated slightly inconsistent padding (`py-0.5` vs `h-5`).
- **Action Taken:** Introduced `<app-badge>` (wrapping Zard UI's `ZardBadgeComponent`) and `<app-delivery-status-badge>`, added `host: { class: 'inline-flex items-center shrink-0' }` across all badge components, replaced all ad-hoc badge `<span>` elements across Rules, Channels, Inbox, Events, and Admin views, and added `app-badge.component.spec.ts`.

### CV-020 — Standardizing on Zard UI Form/Table Primitives & Solving CDK Overlay + Top-Layer Conflicts
- **Phase:** Post-M5 Component Consistency Pass
- **Context:** Audited remaining raw HTML controls and installed Zard UI `select`, `checkbox`, `textarea`, and `table` alongside existing `input`, `input-group`, `button`, `badge`, `switch`, `alert`, and `empty`.
- **Findings from Inspecting Generated Source Code:**
  1. `ZardSelectComponent` renders its dropdown via Angular CDK `Overlay` (`.cdk-overlay-container` appended to `document.body`). Native `<dialog>.showModal()` lives in the browser top layer above `.cdk-overlay-container`, which would make `<z-select>` dropdowns invisible inside our Rule Builder and Channel Configurator drawers.
  2. `@angular/cdk/overlay-prebuilt.css` was not yet imported in `apps/web/src/styles.css`, which is required for CDK overlay fixed positioning and backdrop stacking.
  3. `ZardSelectComponent.selectItem()` explicitly rejects `value === ''`, which would break the `"None"` option in the Rule Builder's optional Metric Filter.
- **Action Taken:** Imported `@angular/cdk/overlay-prebuilt.css`, built reusable `AppSlideOverComponent` (`z-40`/`z-50` with `Escape` check for active `.cdk-overlay-pane`s so `z-select` closes before the drawer), used `'none'` sentinel for the optional Metric Filter, and migrated all views to Zard `select`, `input`, `input-group`, `textarea`, `checkbox`, and `table`.

### CV-022 — Full-Stack Code Review: Removing Duplication, Dead Code & Abstraction Leaks
- **Phase:** Post-M5 Code Quality Pass
- **Backend Findings Fixed:**
  1. `WorldEventRow` and its JSON-parsing mapper were duplicated across `RulesService`, `DeliveriesService`, and `EventsService`; `SourceRunRow` mapping was duplicated twice inside `EventsService`. Extracted to `apps/api/src/database/row-mappers.ts`.
  2. `DeliveriesService` repeated the 12-line joined `SELECT` query and 17-line suppressed-delivery insertion block. Extracted `DELIVERY_JOIN_SELECT` and `recordSuppressedDelivery()`.
  3. `ChannelsService.sendTestNotification()` contained a hardcoded `channelType === 'slack' ? ... : channelType === 'webhook' ? ...` ternary when globally disabled (violating our pluggable adapter abstraction). Replaced with `adapter.renderPreview(...)` and extracted `assertValidConfig()` + shared `validateDeliveryMode()`.
  4. `RulesService` duplicated parameter normalization between `createRule()` and `updateRule()`. Extracted `prepareRuleParams()`.
- **Frontend Findings Fixed:**
  1. Removed dead/unused `shared/components/card/` directory (left over after the hairline-list redesign).
  2. Extracted reusable `AppSegmentedControlComponent` (replacing 3 duplicated filter bars) and `AppConfirmDeleteComponent` (replacing duplicated 2-step delete state/markup across Rules and Channels).
  3. Consolidated `getChannelIcon`, `extractSingleSelectValue`, `CATEGORY_FILTER_OPTIONS`, `formatCategoryLabel`, and `severityAccentBarClass` into `shared/ui/ui-helpers.ts`.
  4. Simplified `AlertApiService` with `buildFilterParams()` and removed unused modal close handlers superseded by `[z-dialog-close]`.

### CV-023 — Zard `<z-skeleton>` Adoption, Live Chrome CLS Audit & Micro-Shift Elimination
- **Phase:** Post-M5 Loading UX & Layout Stability
- **Findings from Live Chrome DevTools Performance Trace (No Throttling + Slow 3G):**
  1. **Layout-shift risks before fix:** Plain 1-line `@defer @placeholder` text boxes (~86px tall) caused a large vertical jump on hydration; uninitialized arrays briefly flashed `<z-empty>` on Rules/Inbox and omitted the 4-cell Admin telemetry strip until `refreshAll()` resolved; the Rule Builder's Live Dry-Run Preview collapsed before the first response.
  2. **Measured after geometry-matched `<app-view-skeleton>`:** Verified **`CLS = 0.0000`** on both cold reload and Slow 3G, with **`0px` vertical shift** across all 5 views (`rules`, `channels`, `inbox`, `events`, `admin`) and stable Rule Builder preview (`min-h-[136px]` + `opacity-60` re-evaluation).
  3. **Live trace caught 3 subtle polish issues:**
     - `CLSCulprits` logged a micro-shift on the top-bar `Sync` button (and double-spinner inside `icon-xs` dry-run button) because `z-button[zLoading]` prepended a spinner icon next to the existing `lucideRefreshCw` icon, momentarily widening the button. Fixed by animating `lucideRefreshCw` in place (`[class.animate-spin]`) with `[disabled]`.
     - In Light Mode, the active sidebar nav item's `<z-skeleton>` had low contrast against `bg-sidebar-accent`. Added `bg-foreground/15` on the active item's counter skeleton.
     - Chrome DevTools flagged `<label for="...">` pointing at custom `<z-select>` elements (`metric-field`, `sim-cat`, `sim-sev`, schema selects). Switched `<z-select>` labels to `<span id="...-label">` + `aria-labelledby`.
- **Verification:** Added `view-skeleton.component.spec.ts` covering all 5 variants, accessible `role="status"` + `aria-hidden="true"` contract, sidebar counter transitions, and zero empty-state flash across all 5 views (`16/16` Karma tests passing; initial bundle `474 kB`, well within the 500 kB budget).

### CV-024 — Human-Flagged Dark Mode Control Contrast: Replacing Inverted White Buttons & Switches
- **Phase:** Post-M5 Visual Polish
- **Issue Flagged by User:** In Dark Mode, `--primary` was set to `#f4f6fa` (`--primary-foreground: #090a0f`), causing primary buttons (`+ New Rule`, `Poll Feed Now`, `Create Rule`, `Retry`) to appear as blinding white slabs and active `<z-switch>` toggles to render as stark white pills with black circular thumbs against the `#090a0f` dark canvas. Additionally, `button.variants.ts` lacked a `<button>` hover state on `default` (only `[a]:hover:bg-primary/80`) and used overly faint `dark:bg-input/30` (~3.6% white) on `outline` buttons.
- **Fix Applied:**
  1. Switched `.dark` `--primary` to `#0277b5` and `--primary-foreground` to `#f8fafc` (4.87:1 WCAG AA contrast), harmonizing buttons, active switches, and checked checkboxes with WorldPulse's sky-blue operational accent.
  2. Updated `switch.variants.ts` and `switch.component.ts` so dark-mode switches use a sky-blue ON track + white thumb and a muted `white/10` bordered OFF track + `slate-400` thumb (immediately distinguishable without harsh glare).
  3. Upgraded `button.variants.ts` (`default`, `outline`, `secondary`, `ghost`, `link`), `checkbox.variants.ts`, `segmented-control.component.ts`, and the sidebar theme button with cohesive dark surfaces and hover elevation.
- **Verification:** Live Chrome visual audit across Dark Mode (ON/OFF switch states, dialogs, channels, admin console) and Light Mode regression check; refreshed screenshots `01`, `02`, `05`.

### CV-025 — Root-Causing & Eliminating Admin Console Button/Badge Text-Size Jumps
- **Phase:** Post-M5 Transition & Layout Stability Bugfix
- **Issue Flagged by User:** Buttons and badges in Admin Console exhibited visible text-size/sizing jumps during skeleton-to-data hydration and live state updates (toggling kill switches, refreshing, polling, retrying, filtering).
- **Root Causes Confirmed via Live Chrome `get_css_styles` & Performance Trace:**
  1. **Unscoped `transition-all` (`150ms`)** in generated Zard `button.variants.ts`, `badge.variants.ts`, `switch.variants.ts`, and `input-group.variants.ts` interpolated `font-size`, `line-height`, `padding`, `border-radius`, and dimensions whenever elements mounted or reconciled classes/webfonts.
  2. **Dual `[class]` binding collision on `<z-badge>`:** `AppBadgeComponent` bound `<z-badge [class]="badgeClasses()">` while `ZardBadgeComponent` also bound `host: { '[class]': 'classes()' }`, causing class churn when `tone()` flipped (`ACTIVE` ↔ `HALTED`, `FAILED` → `SENT`), amplified by `transition-all`.
  3. **Double-icon loading expansion & oversized `sm` select trigger:** `[zLoading]` prepended a spinner icon beside existing icons on `Poll Feed Now`, `Retry`, and `Test` (+16–18px width jump), and `selectTriggerVariants` kept `text-sm py-2` (`14px` + `16px` padding) inside a `28px` `data-[size=sm]:h-7` trigger.
- **Fixes & Verification:**
  - Replaced `transition-all` with property-scoped transitions (`transition-colors` / `transition-[color,background-color,border-color,opacity,box-shadow]`) across all Zard variants.
  - Added `zClass` input on `ZardBadgeComponent` and switched `AppBadgeComponent` to `<z-badge [zClass]="badgeClasses()">` so the host has a single atomic class owner.
  - Swapped/spun icons in place on `Refresh`, `Poll Feed Now`, `Retry`, and `Test` so button widths stay 100% constant during async actions.
  - Added `data-[size=sm]:py-1 data-[size=sm]:text-xs` to `selectTriggerVariants`.
  - Added dynamic status-flip regression test in `app-badge.component.spec.ts` (`17/17` Karma tests passing) and re-verified live in Chrome: **`CLS = 0.00`**, **0 `CLSCulprits`**, `10px / h-5` locked on badges across Kill Switch toggles, and `12px / py-1` on `sm` selects.

### CV-026 — Lazy-Loaded Angular Routing with Zero-Flash Cold-Reload State Sync
- **Phase:** Post-M5 Navigation & Routing Enhancement
- **Implementation:** Migrated from signal-only `@switch/@defer` view toggling to lazy-loaded Angular Router routes (`/rules`, `/inbox`, `/events`, `/channels`, `/admin`, root/wildcard → `/rules`) with per-page titles and semantic `<a [routerLink]>` sidebar links.
- **Subtle Cold-Reload Edge Case Handled Upfront:** On a direct reload of `/admin`, Angular's `NavigationEnd` fires asynchronously after the lazy `admin-view-component` chunk loads. Reading `window.location.pathname` synchronously inside `AppStateService.readInitialSection()` and showing `<app-view-skeleton [variant]="state.activeSection()" />` before `<router-outlet>`'s first `(activate)` ensures that frame 0 on `/admin` already shows `Ops Admin / Admin Mode` and the Admin skeleton (zero flash of Subscriber mode or Rules skeleton).
- **Verification:** `npm run build:web` (`477.28 kB` initial bundle, 5 lazy route chunks), `npm run test:web` (`18/18` Karma tests), and live Chrome reload verification across `/`, `/rules`, `/inbox`, `/events`, `/channels`, `/admin`, and `/does-not-exist` (0 console errors).

### CV-027 — Restoring Pointer Cursors Across Tailwind v4 Preflight & Zard Select Overrides
- **Phase:** Post-M5 Interaction Polish
- **Root Cause:** Tailwind CSS v4 intentionally changed `button` preflight from `cursor: pointer` to `cursor: default`, and Zard UI's generated `select.variants.ts` explicitly applied `cursor-default` on `selectItemVariants` and `selectScrollButtonVariants` (which overrides `@layer base` rules).
- **Fix & Verification:** Added a comprehensive `@layer base` pointer rule in `apps/web/src/styles.css` for enabled native/ARIA interactive elements, replaced `cursor-default` with `cursor-pointer` in `select.variants.ts`, added explicit `cursor-pointer` on `button.variants.ts`, `selectTriggerVariants`, switch labels, boolean field labels, and mobile backdrop. Verified live in Chrome (`get_css_styles` confirmed `cursor: pointer` across buttons, switches, selects, select options, segmented controls, sidebar links, and simulator cards) and ran `npm run build:web && npm run test:web`.

### CV-028 — Empirical Preflight, Safe SQLite Additive Migrations & Multi-User RBAC Verification
- **Phase:** Post-M5 Product & Usability Expansion
- **Checks & Safeguards Applied:**
  1. **Live keyless feed preflight (`docs/ai-process/scratch/preflight-live-feeds.cjs`):** Tested candidate feeds before writing code (`BBC_WORLD_RSS` HTTP 200 in `194ms`, `COINGECKO_MARKETS` HTTP 200 in `387ms`, `BINANCE_24H` HTTP 200 in `482ms`) and wired CoinGecko → Binance automatic fallback so rate limits never break the Markets feed.
  2. **Non-destructive SQLite schema upgrade:** Because reviewers or existing local instances already have `data/world-alerts.sqlite`, added `ensureColumn()` (`PRAGMA table_info` + `ALTER TABLE ADD COLUMN`) for `alert_rules.region_filter` and `deliveries.read_at`, plus idempotent per-user seeding so Maya Chen's workspace seeds automatically without wiping Alex's existing rows.
  3. **Live API E2E verification (`docs/ai-process/scratch/verify-v2-e2e.cjs`):** Verified real HTTP requests against port 3000: all 3 logins (`201`), strict per-user rule & channel isolation, `403 Forbidden` when Alex calls `/api/admin/overview`, live BBC RSS poll (`10` real headlines ingested), live Markets poll (`5` snapshots ingested, `2` alerts dispatched), and Admin cross-user rule inventory (`Alex Rivera` + `Maya Chen`).
  4. **Build & Test Suites:** `npm run test:api` (**22/22** Jest tests pass), `npm run test:web` (**19/19** Karma tests pass), `npm run build:web` (**491.39 kB** initial total, within 500 kB budget with 6 lazy chunks including `/login`).

### CV-029 — Adapting Email Message Preview Card to Semantic Dark/Light Tokens
- **Phase:** Post-M5 Dark Mode Polish
- **Issue Flagged by User:** In `/inbox` (and Test Delivery / Admin Payload Inspector dialogs), the Email Message card inside `NotificationPreviewComponent` used hardcoded light palette classes (`bg-white`, `bg-slate-50`, `border-slate-200`, `text-slate-900`, `bg-slate-900`), leaving a bright white email frame on top of the Dark Mode workspace.
- **Fix & Verification:** Replaced all hardcoded light classes in `apps/web/src/app/shared/ui/notification-preview.component.ts` with semantic tokens (`bg-card dark:bg-background/60`, `bg-surface-subtle`, `border-border`, `text-foreground`, `text-muted-foreground`), standardized `MIME / HTML` on `<app-badge tone="neutral">`, and upgraded the source link CTA to `<a z-button zSize="sm">`. Verified via `npm run build:web && npm run test:web`.

### CV-030 — Enhancing Dark & Light Hover Contrast on Clickable Cards
- **Phase:** Post-M5 Interaction Polish
- **Root Cause:** On Dark Mode cards (`#11131a`), previous hovers transitioned from `bg-surface-subtle/60` (`#141720` at 60%) to `bg-surface-subtle` (`#141720` at 100%) — a luminance delta of less than 2%, making hover feedback nearly invisible on Simulator preset cards, Demo Account login cards, Inbox items, and Rule Builder option tiles.
- **Fix & Verification:** Applied property-scoped transitions (`transition-[color,background-color,border-color,box-shadow]` / `transition-colors` — avoiding `transition-all`) with crisp `hover:border-sky-500/50 dark:hover:border-sky-400/50`, `hover:bg-accent/70 dark:hover:bg-white/[0.06]`, and subtle shadow/label tint across all clickable cards and list rows. Verified via `npm run build:web && npm run test:web`.

### CV-031 — Auditing Generated Zard `tooltip` Source Before Wiring (Angular 19 Compatibility & Animation Bug)
- **Phase:** Post-M5 Component Library Standardization
- **Findings from Inspecting Generated `shared/components/tooltip/`:**
  1. `tooltip.ts` imported `DOCUMENT` from `@angular/core` (an Angular 20+ export), which fails under Angular `19.2.0` where `DOCUMENT` lives in `@angular/common`.
  2. `tooltip.variants.ts` matched `data-[state=opened]:animate-in` while `ZardTooltipDirective.show()` sets `state.set('open')`, silently disabling the entrance animation.
  3. Default `bg-foreground text-background` produced a stark white bubble in Dark Mode and lacked `pointer-events-none`.
- **Action Taken:** Fixed `DOCUMENT` import to `@angular/common`, aligned animation selector to `data-[state=open]`, added `pointer-events-none` and refined dark/light tooltip surfaces (`bg-slate-900 dark:bg-[#1b1f2e]`), replaced every native `title` attribute across the app, and wired contextual `[zTooltip]` hints across all 8 UI components. Verified with `npm run build:web && npm run test:web`.

### CV-032 — Full-App Runtime Console & Network Audit Caught `POST /api/auth/logout` `401` Race
- **Phase:** Post-M5 Runtime Console Audit
- **What Happened:** User requested a runtime console error audit (sharing a Chrome extension message-channel error observed in their browser on `/inbox`). Running an automated headless Chrome CDP audit across all routes, modals, dropdowns, tooltips, persona switches, and sign-out confirmed **0 app-originated console errors on `/inbox`**, while uncovering a real ordering bug during Sign Out:
  - `AuthService.logout()` called `this.clearSession()` *before* firing `POST /api/auth/logout`, causing `authInterceptor` to omit the `Authorization: Bearer` header and `StrictAuthGuard` to reject the request with `401 Unauthorized` (both logging a red console network error and failing to revoke the SQLite session row).
- **Fix & Verification:** Reordered `AuthService.logout()` to await `POST /api/auth/logout` before clearing the local token (and added `revokeOnServer = false` when signing out after an already-expired `401`), added a Karma regression test with `authInterceptor`, and re-ran the full Chrome CDP audit confirming **0 console errors, 0 uncaught exceptions, and 0 4xx/5xx network errors** across all 6 end-to-end scenarios.

### CV-033 — Workspace-Root TypeScript Server & Monorepo Config Audit (Fixing 190+ IDE/Root-Scope TS Errors)
- **Phase:** Post-M5 Codebase Type-Safety Audit
- **What Happened:** Running `tsc --noEmit` from inside each package passed, but auditing all 154 `.ts` files via `tsserver` and the TypeScript Compiler API from the **monorepo root (`d:\Projects\sonrisa`)** uncovered 4 concrete issues that caused IDE Problems panel errors:
  1. **Missing `packages/shared/tsconfig.json`:** `packages/shared` only had `tsconfig.{base,cjs,esm,types}.json`, so `tsserver` fell back to an inferred ES5 project and raised 4 `TS2339` errors (`Property 'includes' does not exist on type 'readonly string[]'`) in `packages/shared/src/constants.ts`.
  2. **Missing explicit `typeRoots` in `apps/api/tsconfig.json` and `apps/web/tsconfig.json`:** When TypeScript resolved `@types` from the repo root (where there is no root `node_modules`), `apps/api/test/*.spec.ts` raised 115 Jest global errors and `apps/web/src/**/*.spec.ts` raised 78 Jasmine global errors.
  3. **Accidental circular dependency `"world-alert-platform": "file:../.."`** in `apps/api/package.json` and `packages/shared/package.json`, creating recursive `node_modules/world-alert-platform` directory junctions that trapped directory crawlers and language servers.
  4. **Unused locals (`TS6133`)** in generated `apps/web/src/app/shared/components/select/select.component.ts` (`element` param in `navigateTo`, unused `blurButton()` method).
  5. **Stale `node_modules/@world-alert/shared` `.d.ts` cache in IDE Angular Language Service:** Because `@world-alert/shared` resolved through `node_modules` (which IDE language servers do not file-watch), editing `packages/shared` (e.g. adding `AdminOverview.autoPoll`) left stale type errors in `apps/web` until manual restart.
- **Fix & Verification:** Added `packages/shared/tsconfig.json`, configured `"typeRoots": ["./node_modules/@types"]` in `apps/api/tsconfig.json` and `apps/web/tsconfig.json`, mapped `"@world-alert/shared": ["../../packages/shared/src/index.ts"]` in `apps/web/tsconfig.json` so Angular LS/TS Server always resolves live shared TypeScript source, removed the circular `world-alert-platform` dependency & junctions, cleaned up the 2 `TS6133` items in `select.component.ts`, and added a root `npm run typecheck` script. Re-verified **0 errors** across all 154 files in `tsserver`, Compiler API, Angular `performCompilation` (`extendedDiagnostics` as errors), `--noUnusedLocals --noUnusedParameters`, Jest (`23/23`), Karma (`21/21`), and production builds.

### CV-034 — Auditing Generated Zard `sonner` Source Before Wiring (CDK 19 & Lucide v1 Compatibility)
- **Phase:** Post-M5 Component Library Standardization
- **Findings from Inspecting Generated `shared/components/sonner/`:**
  1. `sonner.component.ts` called `this.directionality?.valueSignal()` (an `@angular/cdk` 20+ API) — absent in `@angular/cdk@19.2.19`. Replaced with a reactive `toSignal(this.directionality.change, { initialValue: this.directionality.value })` signal.
  2. `sonner.component.ts` imported `lucideLoader2`, which was renamed to `lucideLoaderCircle` in `@ng-icons/lucide@31.4.0`.
- **Action Taken:** Fixed both compatibility issues, mounted `<z-sonner [theme]="state.theme()" position="top-right" [richColors]="true" [closeButton]="true" [duration]="4500" />` at the root of `AppComponent` (replacing the custom toast overlay and staying above CDK modals via `topLayer`), delegated `AppStateService.notify()` and `dismissToast()` to `ZardSonnerService`, and added a Karma regression test (`22/22` passing).

### CV-035 — Full-Stack Code Quality, Security & Best-Practices Review (8 Concrete Fixes)
- **Phase:** Post-M5 Code Review & Hardening
- **Backend Findings & Fixes:**
  1. **SSRF Redirect Bypass & CGNAT Blocking:** Added `redirect: 'error'` on outbound `fetch()` calls in `SlackChannelAdapter` and `WebhookChannelAdapter` (preventing 302 redirects to internal metadata IPs) and blocked CGNAT `100.64.0.0/10` in `url-safety.util.ts`.
  2. **Orphaned-Rule Ownership Check in `DeliveriesService.markRead()` + Cross-User Channel Invariant:** Closed the case where deleting a rule bypassed `ruleOwner.user_id !== userId` (now requires proven ownership via rule or channel), and guarded `dispatchSingle()` with `channel.userId !== rule.userId`.
  3. **Atomic Channel Deletion & Pausing Orphaned Rules:** Wrapped `ChannelsService.deleteChannel()` + `alert_rules` cleanup in a SQLite transaction scoped to `WHERE user_id = ?`, and allowed `RulesService.updateRule()` to pause (`isActive: false`) a rule whose only channel was previously deleted while still blocking re-activation without a channel.
  4. **Service-Layer Event Validation & Auto-Poll Overlap Guard:** Added `title`/`summary`/category/severity/`http(s)` URL validation in `EventsService.simulateEvent()` (blocking `javascript:`/`data:` URIs) and an `autoPollInFlight` flag preventing overlapping `setInterval` polls.
- **Frontend Findings & Fixes:**
  5. **Dry-Run Preview Race Condition:** Added monotonic `previewSeq` tracking in `RulesViewComponent.runDryRunPreview()` and timer cancellation in `closeDrawer()` so stale responses never overwrite newer previews.
  6. **Memoized Channel Lookup & `computed()` Accounts:** Replaced per-row `new Map()` reallocation in `RulesViewComponent.resolveRuleChannels()` with a `computed()` `channelMap`, converted `LoginViewComponent.accounts` to `computed()`, and blocked protocol-relative open redirects (`!redirect.startsWith('//')`).
  7. **CSV Formula Injection Neutralization:** Prefixed leading `=`, `+`, `-`, `@`, `\t`, `\r` cells with `'` in `AdminViewComponent.exportAuditCsv()`.
  8. **Router Subscription Cleanup & Safe External URLs:** Added `takeUntilDestroyed()` to `AppStateService`'s `Router.events` subscription and `safeExternalUrl()` (`http:`/`https:` allowlist) in `EventsFeedComponent` and `NotificationPreviewComponent`.
- **Verification:** Added regression tests in `channel-adapters.spec.ts`, `pipeline.integration.spec.ts`, and `app.component.spec.ts`; verified `npm run typecheck`, `24/24` Jest, `23/23` Karma, and clean production builds.




