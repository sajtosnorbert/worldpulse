# AI Prompt History

This document records **all prompts** sent to the AI assistant during the assignment, in chronological order, along with annotations on intent, key outputs, and human steering decisions.

> **Language note:** Prompts #001–#004 were originally written in Hungarian and translated to English below (per Prompt #005) so that all repository artifacts are consistently readable in English for reviewers.

---

## Prompt #001 — Task Analysis & Initial Plan Draft
- **Timestamp:** 2026-12-08 10:07 (+01:00)
- **Phase:** Milestone 0 (Planning)
- **Attachment:** `task-04-feature-design-and-build.docx` (2-page brief)
- **Prompt (translated to English):**
  > I received the attached document from Sonrisa as a take-home interview assignment. Analyze it and create a plan for completing the task.
- **Intent:** Deconstruct the assignment requirements, surface hidden ambiguities in the vague PM brief, and draft a structured execution strategy.
- **AI Output Summary:**
  - Identified that process artifacts and critical validation of AI outputs are the primary evaluation criteria, not just final code volume.
  - Broke down 6 ambiguity areas in the PM brief (importance definition, data sources, deduplication, channel extensibility, admin view, auth scope).
  - Proposed a 24-hour phased plan and asked 3 scoping questions: preferred tech stack, actual available hours, and desired emphasis/adjustments.
- **Human Review & Steering:**
  - The initial 24-hour plan was too broad for my actual available time and lacked stack specificity. Decided to constrain scope to **max 8 hours**, lock in my core stack (**TypeScript, Node, NestJS, Angular, Tailwind CSS, Zard UI**), and shift emphasis toward the **frontend experience**.

---

## Prompt #002 — Constraining Tech Stack, Timebox, and Emphasis
- **Timestamp:** 2026-12-08 10:12 (+01:00)
- **Phase:** Milestone 0 (Planning)
- **Prompt (translated to English):**
  > 1. typescript, node, nestjs, angular, tailwind css, zard ui
  > 2. max 8 hours
  > 3. stronger frontend focus
- **Intent:** Re-scope the plan to 8 realistic hours using my strongest stack and prioritize frontend architecture/UX.
- **AI Output Summary:**
  - Verified Zard UI setup requirements (Angular 19+, Tailwind v4, copy-paste shadcn-style components) and local runtime versions (`Node v25.7.0`, `npm 10.9.2`, `git 2.56.1`).
  - Refined the plan into 6 timeboxed milestones (M0–M5) totaling 8 hours.
  - Proposed schema-driven channel configuration in Angular (paired with NestJS `ChannelRegistry`), a "Test against recent events" dry-run Rule Builder, Sandbox/Capture previews for Email & Slack Block Kit, and an Admin Operations Dashboard with Event Simulator and Channel Kill Switch.
  - Flagged Windows + Node 25 native SQLite compilation risk upfront.
- **Human Review & Steering:**
  - Reviewed the refined 8-hour scope and explicit non-goals; approved moving into Milestone 0 execution.

---

## Prompt #003 — Approving Milestone 0 Execution
- **Timestamp:** 2026-12-08 10:15 (+01:00)
- **Phase:** Milestone 0 (Setup & Plan Commit)
- **Prompt (translated to English):**
  > Go ahead.
- **Intent:** Initialize the git repository and create the initial planning and process-tracking documents before writing any application code.
- **AI Output Summary:**
  - Initialized git repository on `main`, created `.gitignore` (excluding `task/`, build outputs, local DB files), `docs/00-plan-of-attack.md`, `docs/ai-process/prompt-log.md`, and `docs/ai-process/critique-and-validation.md`.
  - Discovered git `user.name` and `user.email` were not configured on this machine before attempting the first commit.

---

## Prompt #004 — Git Author Setup & Proceeding Through Implementation
- **Timestamp:** 2026-12-08 10:20 (+01:00)
- **Phase:** Milestones 0 → 5 (Framing, Architecture, Backend, Frontend, Audit & E2E)
- **Prompt (translated to English):**
  > 1. Sajtos Norbert, sajtos.norbert@gmail.com
  > 2. Looks good.
- **Intent:** Provide git author details for the Milestone 0 commit and approve executing the plan across design, backend, frontend, critical audit, and live E2E verification.
- **AI Output Summary & Verification Highlights:**
  - **M0–M1 (`d9d8357`, `c237e73`):** Committed Plan of Attack, ran `preflight-check.cjs` verifying `node:sqlite` and real USGS GeoJSON payload structure (`CV-004`, `CV-005`), and wrote problem framing, architecture docs, and ADR-001–ADR-004.
  - **M2 (`3dd1be3`):** Implemented modular NestJS backend (`Events`, `Rules`, `Channels`, `Deliveries`, `Admin`), SQLite schema + seed data, and 16 passing Jest unit/contract/integration tests.
  - **M3 (`868b041`):** Caught deprecated `@ngzard/ui` and `lucide-angular` (`CV-006`, `CV-007`), initialized `zard-cli`, verified exact Zard UI component variant types (`CV-008`), and built the Angular 19 + Tailwind v4 + Zard UI frontend (User Workspace + Admin Operations Dashboard) with 4 passing Karma tests.
  - **M4 (`dc46e7a`):** Hardened SSRF checks against IPv6/mapped bypasses (`CV-009`), added referential/enum validation (`CV-010`), resolved Angular 500 kB bundle budget warning via `@defer` (`CV-011`), and added 2-step delete confirmations (`CV-012`).
  - **M5 (`cf5cd25`, `a19068e`):** Live boot caught broken `dist/src/main.js` output path (`CV-013`) and missing `@Optional() @Inject(SQLITE_DB_PATH)` NestJS DI crash (`CV-014`); added `app-di.spec.ts` (18/18 Jest tests passing). Ran full live Chrome E2E verification across 5 flows, captured screenshots (`01`–`05`), resolved Chrome DevTools a11y/layout findings (`CV-015`), and finalized `README.md`.

---

## Prompt #005 — Switching Entire Session & Logs to English
- **Timestamp:** 2026-12-08 10:42 (+01:00)
- **Phase:** Post-M5 Documentation Polish
- **Prompt (verbatim):**
  > I would like to switch to english from now on, please replace hungarian parts in the prevous logs as well
- **Intent:** Ensure all communication and repository logs are consistently written in English for international reviewer readability.
- **AI Output Summary:**
  - Scanned all Markdown documentation across the repository; confirmed only `docs/ai-process/prompt-log.md` contained Hungarian text.
  - Translated Prompts #001–#004 in `docs/ai-process/prompt-log.md` into English, appended Prompt #005, and committed the update cleanly.

---

## Prompt #006 — Critical UX & Visual Design Review (Rejecting Generic AI Layout)
- **Timestamp:** 2026-12-08 10:47 (+01:00)
- **Phase:** Post-M5 Design & UX Overhaul
- **Prompt (verbatim):**
  > Check the current layout and styling of the frontend. It looks too generic AI generated for me. check other similar solutions for better UX and styles. If needed bring up questions so I can decide.
- **Intent:** Challenge the generic "white cards on slate-50 + top tabs + badge soup" visual output, benchmark against real alerting/observability tools (Better Stack, Datadog Monitors, Grafana Alerting, Linear), and steer a high-craft operational redesign.
- **Human Design Decisions (Interactive Q&A):**
  1. **Theme:** Dual Theme (Light + Dark toggle in sidebar), defaulting to Mission Control Dark.
  2. **Layout Shell:** Persistent Left Sidebar Workspace Rail (`Monitoring`, `Integrations`, `Operations`, live status footer) + right-side Slide-Over Drawers.
  3. **UX Depth:** High-Craft Operational overhaul — replace card grids with hairline-divided list rows, add Inter + JetBrains Mono typography, strip developer/prototype copy from UI headings, and make the Rule Builder dry-run auto-update inside a slide-over drawer with a sticky footer.
- **AI Output Summary:**
  - Audited all 5 initial screenshots and benchmarked UX patterns from Better Stack, Datadog Monitors, Grafana Alerting, and Linear.
  - Rebuilt the entire Angular + Tailwind v4 + Zard UI workspace with obsidian dark + crisp light tokens, `color-scheme` native control support, left sidebar rail, structured rule/channel rows, natural-language Rule Formula banner, debounced auto-updating dry-run drawer, and hairline-divided Admin telemetry strip.
  - Re-verified all 6 flows (Dark + Light) in live Chrome @ 1440×900 (`0` app console errors, `0` failed requests, `0` DevTools a11y/form warnings), dropped initial bundle to `447.02 kB` (0 warnings), and recaptured all 6 screenshots (`01`–`06`).

---

## Prompt #007 — Shared Contracts Audit & Refactoring
- **Timestamp:** 2026-12-08 11:01 (+01:00)
- **Phase:** Post-M5 Codebase Hygiene & Refactoring
- **Prompt (verbatim):**
  > check the frontend and backend codebase for shared codebase (reusable types, interfaces) and refactor if applicable
- **Intent:** Identify duplicated TypeScript types, interfaces, DTOs, and enum constants across `apps/api` and `apps/web`, and consolidate them into a single shared package without breaking NestJS CommonJS builds or Angular esbuild bundling.
- **AI Output Summary:**
  - Found ~160 lines of mirrored domain types (`apps/api/src/common/types/domain.types.ts` vs `apps/web/src/app/core/models/alert.models.ts`), duplicated API DTOs (`CreateAlertRuleDto`, `SimulateEventDto`, `AdminOverview`, `RulePreviewResponse`, etc.), duplicated category/severity validation Sets, and an accidental self-referential `"world-alert-platform": "file:../.."` entry in `apps/web/package.json`.
  - Created `packages/shared` (`@world-alert/shared`) with dual CJS + ESM + `.d.ts` output and linked it cleanly via local `file:../../packages/shared` dependencies (preserving isolated `node_modules` between NestJS 11 and Angular 19).
  - Removed the duplicated model files and refactored all backend & frontend services, controllers, components, and tests to import from `@world-alert/shared`.

---

## Prompt #008 — Diagnosing & Fixing Dev API Startup Error
- **Timestamp:** 2026-12-08 11:08 (+01:00)
- **Phase:** Post-M5 Local Smoke Check
- **Prompt (verbatim):**
  > the api endpoint is not working currently, check for startup errors
- **Intent:** Identify and resolve why starting the API locally failed.
- **AI Output Summary:**
  - Reproduced the failure on `npm run dev:api`: `tsx watch src/main.ts` uses `esbuild`, which fails on NestJS parameter decorators (`@Inject` / `emitDecoratorMetadata` not supported by esbuild) — masked earlier because live E2E tests booted `tsc`-compiled `dist/main.js` instead of `dev:api`.
  - Replaced `tsx` with `@nestjs/cli` (`nest start --watch`) + `apps/api/nest-cli.json` pointing to `tsconfig.build.json`.
  - Verified `npm run dev:api` boots cleanly on port 3000 and serves live HTTP requests (`200` on `/api/rules`, `/api/channels/types`, `/api/admin/overview` with admin header; `403` without).

---

## Prompt #009 — Fixing Badge Alignment & Standardizing Reusable Badges
- **Timestamp:** 2026-12-08 11:12 (+01:00)
- **Phase:** Post-M5 Visual & Component Hygiene
- **Attachment:** Screenshot showing misaligned `CRITICAL` and `SENT` badges in the Notification Inbox detail header
- **Prompt (verbatim):**
  > check the 2 badges in the attached screenshot, use reusable badges every time and keep items vertically aligned properly
- **Intent:** Fix vertical misalignment between `<app-severity-badge>` and the adjacent `SENT` status pill, and replace all ad-hoc badge `<span>` markup across views with a single reusable badge component.
- **AI Output Summary:**
  - Identified root cause: `<app-severity-badge>` lacked `host: { class: 'inline-flex items-center shrink-0' }` (defaulting to `display: inline` baseline alignment) while the adjacent `SENT` pill was an ad-hoc `<span>` with different padding/height.
  - Created `AppBadgeComponent` (`<app-badge>`) wrapping Zard UI's `ZardBadgeComponent` with fixed `h-5`, `leading-none`, and `inline-flex items-center` host classes, plus `DeliveryStatusBadgeComponent` (`<app-delivery-status-badge>`), and refactored `SeverityBadgeComponent` + all 5 views (`rules`, `channels`, `inbox`, `events`, `admin`) to use them everywhere.
  - Added Karma regression test (`app-badge.component.spec.ts`) verifying consistent host flex alignment and `h-5` badge heights.

---

## Prompt #010 — Migrating All Inputs, Selects, Checkboxes, Textareas & Tables to Zard UI
- **Timestamp:** 2026-12-08 11:17 (+01:00)
- **Phase:** Post-M5 Component Library Standardization
- **Prompt (verbatim):**
  > for select fields use zard select componponent, for input fields use zard input component, also check for other existing zard components that can be easily used
- **Intent:** Replace remaining raw HTML `<input>`, `<select>`, `<textarea>`, `<input type="checkbox">`, and `<table>` elements with native Zard UI components (`z-select`, `input[z-input]`, `z-input-group`, `textarea[z-textarea]`, `z-checkbox`, `table[z-table]`).
- **AI Output Summary:**
  - Installed `select`, `checkbox`, `table`, and `textarea` via `zard-cli` and inspected their source code before wiring templates.
  - Caught 3 non-obvious integration traps upfront (`CV-020`): (1) `z-select` uses Angular CDK Overlay (`.cdk-overlay-container`), which would render behind native `<dialog>.showModal()` top-layer drawers; (2) `@angular/cdk/overlay-prebuilt.css` was not imported in `styles.css`; (3) `ZardSelectComponent.selectItem` rejects empty string `''` values (requiring a `'none'` sentinel for the optional Metric Filter).
  - Created `AppSlideOverComponent` (CDK-compatible `z-40`/`z-50` drawer with `Esc` guard for open CDK overlays) and migrated `SchemaChannelFormComponent`, `RulesViewComponent`, `ChannelsViewComponent`, and `AdminViewComponent` to Zard UI components throughout.

---

## Prompt #011 — Replacing Custom Dialog/Slide-Over with Zard UI Dialog
- **Timestamp:** 2026-12-08 11:24 (+01:00)
- **Phase:** Post-M5 Component Library Standardization
- **Prompt (verbatim):**
  > for dialogs, use the zard dialog component
- **Intent:** Remove custom overlay/slide-over wrapper and standardize all modal dialogs on Zard UI's `<z-dialog>` (`ZardDialogImports`).
- **AI Output Summary:**
  - Installed `dialog` via `zard-cli` and verified its declarative `<z-dialog [(zVisible)]>` + CDK Overlay architecture (which natively stacks `<z-select>` overlays above open dialogs and provides FocusTrap + focus restoration + `[z-dialog-close]`).
  - Migrated all 4 dialogs (Alert Rule Builder, Channel Configurator, Test Delivery Output, Admin Delivery Payload Inspector) to `<z-dialog>` with responsive `sm:max-w-*` widths and sticky header/footer scrolling, and removed the obsolete `slide-over.component.ts`.

---

## Prompt #012 — Complete Code Review: Deduplication, Reusability & Simplification
- **Timestamp:** 2026-12-08 11:28 (+01:00)
- **Phase:** Post-M5 Full-Stack Code Review
- **Prompt (verbatim):**
  > run a complete code review on the codebase, check for duplacated codes, reusability, simplifying
- **Intent:** Perform a systematic line-by-line review of both backend and frontend to eliminate code duplication, remove dead code/components, fix abstraction leaks, and extract reusable primitives.
- **AI Output Summary:**
  - **Backend (`apps/api`):** Extracted `database/row-mappers.ts` (removed 3 duplicated `WorldEventRow` mappers + 2 `SourceRunRow` mappers), extracted `DELIVERY_JOIN_SELECT` and `recordSuppressedDelivery()` in `DeliveriesService`, extracted `prepareRuleParams()` in `RulesService`, extracted `validateDeliveryMode()` across all 3 channel adapters, extracted `assertValidConfig()` in `ChannelsService`, and replaced a hardcoded `slack`/`webhook` format ternary in `sendTestNotification()` with `adapter.renderPreview(...)`.
  - **Frontend (`apps/web`):** Removed unused `shared/components/card/`, extracted `ui-helpers.ts` (`getChannelIcon`, `extractSingleSelectValue`, `CATEGORY_FILTER_OPTIONS`, `formatCategoryLabel`, `severityAccentBarClass`), created reusable `AppSegmentedControlComponent` (used in 3 views) and `AppConfirmDeleteComponent` (used in 2 views), simplified `AlertApiService` with `buildFilterParams()`, and removed dead close handlers.

---

## Prompt #013 — Zard UI Skeleton Placeholders & Zero-Layout-Shift Verification
- **Timestamp:** 2026-12-08 11:32 (+01:00)
- **Phase:** Post-M5 Loading UX & CLS Hardening
- **Prompt (verbatim):**
  > use the zard placeholder component where applicable, check that replacing the placeholder won't make layout shift, jumps
- **Intent:** Adopt Zard UI's `<z-skeleton>` across all deferred views, initial data fetches, sidebar counters, and async dry-run preview states while guaranteeing zero layout shift (CLS) and no empty-state flashes when real content replaces placeholders.
- **AI Output Summary:**
  - Installed `skeleton` (`ZardSkeletonComponent`) via `zard-cli` and added `AppStateService.initialized` so initial load displays geometry-matched skeletons instead of briefly flashing `<z-empty>` or collapsing Admin's telemetry strip.
  - Built `AppViewSkeletonComponent` (`<app-view-skeleton variant="rules | channels | inbox | events | admin" />`) matching exact header (`44px`), button (`h-7`), search (`h-8`), segmented-control (`h-[30px]`), and row/panel `min-h-[...]` geometry; wired into every `@defer @placeholder` block and pre-init branch across all 5 views, sidebar nav counters, sidebar status pill, and the Rule Builder's `min-h-[136px]` Live Dry-Run Preview.
  - Verified live in Chrome DevTools Performance Trace under both **No Throttling** and **Slow 3G** (`CLS = 0.0000`, `0px` vertical shift on all 5 views), fixed a `Sync` button micro-shift (spinning `lucideRefreshCw` in-place instead of prepending a second spinner via `[zLoading]`), boosted active-tab skeleton contrast in Light Mode, and replaced `<label for>` on custom `<z-select>` elements with `aria-labelledby`. Added 11 new Karma unit tests (16/16 passing).

---

## Prompt #014 — Dark-Mode-Aligned Buttons, Toggles & Interactive Controls
- **Timestamp:** 2026-12-08 11:51 (+01:00)
- **Phase:** Post-M5 Dark Theme Visual Polish
- **Prompt (verbatim):**
  > in dark mode, use buttons and toggles  that aligns with dark mode
- **Intent:** Replace stark inverted white buttons (`--primary: #f4f6fa`) and white-track/black-thumb toggles in Dark Mode with cohesive obsidian-native controls aligned with WorldPulse's sky-blue accent palette.
- **AI Output Summary:**
  - Updated `.dark` `--primary` / `--primary-foreground` in `styles.css` from `#f4f6fa / #090a0f` to `#0277b5 / #f8fafc` (4.87:1 WCAG AA contrast, matching the workspace sky accent).
  - Refined dark-mode variants across `button.variants.ts` (added `<button>` hover + tactile dark top highlight on primary buttons and crisp `#1a1d27`/hairline borders on outline/secondary buttons), `switch.variants.ts` + `switch.component.ts` (sky-blue ON track with crisp white thumb; muted `white/10` OFF track with slate-400 thumb), `checkbox.variants.ts`, `segmented-control.component.ts`, and the sidebar theme toggle button.
  - Verified live in Chrome across both Dark Mode (ON/OFF toggles, primary/outline buttons, checkboxes) and Light Mode, refreshed screenshots `01`, `02`, and `05`, and confirmed 0 console/DevTools warnings.

---

## Prompt #015 — Fixing Admin Console Button & Badge Text-Size Jumps on Transitions
- **Timestamp:** 2026-12-08 11:55 (+01:00)
- **Phase:** Post-M5 Transition & Layout Stability Bugfix
- **Prompt (verbatim):**
  > in admin console there are text size jumps in buttons and badges during skeleton and data switches
- **Intent:** Identify and eliminate visible text-size and width jumps on Admin Console buttons and badges during skeleton-to-data hydration and live data switches (Kill Switch toggles, refreshes, USGS polls, retries, and filter changes).
- **AI Output Summary:**
  - Investigated live in Chrome DevTools (`get_css_styles` + Performance Trace) and pinpointed 3 root causes (`CV-025`): (1) `transition-all` on Zard `button`, `badge`, `switch`, and `input-group` variants animated `font-size`, `line-height`, `padding`, and `width` over `150ms` during mount and class updates; (2) `<z-badge [class]="badgeClasses()">` in `AppBadgeComponent` collided with `ZardBadgeComponent`'s own `host: { '[class]': 'classes()' }` binding on tone switches; (3) `[zLoading]` injected a second spinner icon beside existing icons on `Refresh`/`Poll Feed Now`/`Retry`/`Test`, widening buttons by `+16–18px`, and `<z-select zSize="sm">` rendered `14px` / `py-2` inside a `28px` box.
  - Replaced `transition-all` with property-scoped transitions (`transition-colors` / `transition-[color,background-color,border-color,opacity,box-shadow]`), added a dedicated `zClass` input on `ZardBadgeComponent` used by `AppBadgeComponent`, prevented double-icon button widening on all loading buttons, fixed `z-select[zSize="sm"]` (`text-xs py-1`), added dynamic badge status-flip regression tests, and re-verified `CLS = 0.00` with `0 CLSCulprits` in Chrome.

---

## Prompt #016 — URL Routing & Refresh-Safe Page Persistence
- **Timestamp:** 2026-12-08 12:11 (+01:00)
- **Phase:** Post-M5 Navigation & Routing Enhancement
- **Prompt (verbatim):**
  > add routing for the pages so a browser refresh will keep the location
- **Intent:** Replace signal-only tab switching with Angular Router URL routes so every page has a bookmarkable path, browser refresh preserves the active page, and browser Back/Forward navigation works naturally.
- **AI Output Summary:**
  - Configured lazy-loaded standalone routes in `app.routes.ts` (`/rules`, `/inbox`, `/events`, `/channels`, `/admin`) with per-route document titles, root redirect (`/` → `/rules`), and wildcard fallback (`**` → `/rules`).
  - Synced `AppStateService` (`activeSection`, `role`, `activeUserTab`) directly to Angular `Router` (`NavigationEnd` + synchronous initial pathname read so cold reloads on `/admin` immediately display `Ops Admin / Admin Mode` and `<app-view-skeleton variant="admin">` on frame 0 without flashing subscriber state).
  - Converted sidebar navigation controls in `AppComponent` to semantic `<a [routerLink]>` links with `ariaCurrentWhenActive="page"` and replaced `@switch/@defer` with `<router-outlet>` + initial chunk-load skeleton fallback.
  - Added routing unit tests (`app.component.spec.ts`, 18/18 Karma tests passing) and verified full browser reloads on `/admin` and `/channels` plus `/does-not-exist` fallback live in Chrome.

---

## Prompt #017 — Consistent Pointer Cursors on All Clickable Controls
- **Timestamp:** 2026-12-08 12:15 (+01:00)
- **Phase:** Post-M5 Interaction Polish
- **Prompt (verbatim):**
  > for every clickable element use pointer cursor, currently there are cases where the cursor stays default
- **Intent:** Ensure every enabled interactive control across the app shows `cursor: pointer` instead of Tailwind v4's default arrow cursor.
- **AI Output Summary:**
  - Added a global `@layer base` pointer rule in `styles.css` covering all enabled `button`, `[role="button"]`, `[role="option"]`, `[role="menuitem"]`, `[role="switch"]`, `[role="tab"]`, `a[href]`, `summary`, `select`, `input[type="checkbox"]`, and `input[type="radio"]` elements (Tailwind v4 Preflight removed `cursor: pointer` from buttons).
  - Replaced explicit `cursor-default` overrides in Zard `select.variants.ts` (`selectItemVariants` and `selectScrollButtonVariants`) with `cursor-pointer`, added `cursor-pointer` to `button.variants.ts`, `selectTriggerVariants`, `<z-switch>` labels, schema boolean labels, and the mobile nav backdrop.

---

## Prompt #018 — Feature Expansion: Multi-User Demo Login, Live Keyless Feeds, SSE & UX Upgrades
- **Timestamp:** 2026-12-08 12:23 (+01:00)
- **Phase:** Post-M5 Product & Usability Expansion
- **Prompt (verbatim):**
  > based on the original requirement documentation, what other features and changes should be made to make the service better and more usable. come up with questions that I can answer if needed.
- **User Decisions (Interactive Q&A):**
  - Selected **all 3 tracks**: (1) Quick UX wins (region filter, rule templates/clone, channel health & delete guard, inbox search/unread, Admin All Rules + Retry All + CSV export), (2) Live keyless feeds for Breaking News & Markets + scheduled auto-poll + SSE live updates, (3) Multi-user demo isolation + lightweight demo login screen with pre-filled credentials.
  - Confirmed **100% keyless & deterministic** data sources (no required API keys).
- **AI Output Summary:**
  - Ran empirical preflight check (`docs/ai-process/scratch/preflight-live-feeds.cjs`) confirming HTTP 200 on BBC World RSS (`194ms`), CoinGecko Markets (`387ms`), and Binance 24hr ticker (`482ms`).
  - Extended `@world-alert/shared` and `apps/api`: added SQLite `users`/`sessions` + safe additive migrations (`region_filter`, `read_at`), seeded 3 isolated demo accounts (`Alex Rivera`, `Maya Chen`, `Ops Admin`), implemented `AuthModule` + Bearer token guards (enforcing `403` on `/api/admin/*` for subscribers), built `BbcNewsSourceService`, `MarketsSourceService` (CoinGecko + Binance fallback), `RealtimeService` (`GET /api/events/stream` SSE), scheduled auto-polling, region matching, channel health metrics, inbox read/mark-all-read, Admin cross-user rule toggling, and bulk `retry-all`.
  - Built `/login` with pre-filled credentials + 1-click demo persona cards, HTTP `authInterceptor`, `authGuard`/`adminGuard`/`guestGuard`, sidebar persona switcher & sign-out, live `EventSource` stream integration, and all UX upgrades across Rules, Channels, Inbox, and Admin Console. Added `ADR-005` and verified via Jest (`22/22`), Karma (`19/19`), live API E2E script (`verify-v2-e2e.cjs`), and login UI screenshot (`00-demo-login.png`).

---

## Prompt #019 — Theme-Aligned Dark Mode Email Preview Card
- **Timestamp:** 2026-12-08 12:48 (+01:00)
- **Phase:** Post-M5 Dark Mode Visual Polish
- **Prompt (verbatim):**
  > in the notification page, the email message component has the same style in dark mode, fix that to follow the general styling
- **Intent:** Replace hardcoded light-only Tailwind classes (`bg-white`, `bg-slate-50`, `text-slate-900`, `border-slate-200`) on the Email Message preview card with semantic theme tokens so it adapts cleanly to Dark Mode as well as Light Mode.
- **AI Output Summary:**
  - Updated `NotificationPreviewComponent` (`notification-preview.component.ts`) Email card to use semantic theme surfaces (`bg-card dark:bg-background/60`, `bg-surface-subtle`, `border-border`, `text-foreground`, `text-muted-foreground`), replaced the raw `MIME / HTML` pill with reusable `<app-badge tone="neutral">`, and upgraded the `Open Source Event ↗` link to `<a z-button zSize="sm">` for consistent dark/light button styling.

---

## Prompt #020 — Hover Feedback Across Clickable Cards & Interactive Rows
- **Timestamp:** 2026-12-08 12:50 (+01:00)
- **Phase:** Post-M5 Interaction Polish
- **Prompt (verbatim):**
  > for the clickable cards add hover effect
- **Intent:** Add crisp, clearly perceptible hover feedback in both Light and Dark modes on every clickable card and interactive list item without introducing layout shift.
- **AI Output Summary:**
  - Upgraded hover elevation, surface contrast (`hover:bg-accent/70 dark:hover:bg-white/[0.06]`), sky border highlights (`hover:border-sky-500/50 dark:hover:border-sky-400/50`), and subtle shadow across Demo Login account cards (`login-view.component.ts`), Admin Incident Simulator preset cards (`admin-view.component.ts`), Notification Inbox delivery items (`inbox-view.component.ts`), Rule Builder category/severity radio cards & destination checkbox rows (`rules-view.component.ts`), and list/table rows (`channels-view.component.ts`, `events-feed.component.ts`, `admin-view.component.ts`).

---

## Prompt #021 — Notification Inbox Left Accent Bar on Hover
- **Timestamp:** 2026-12-08 12:51 (+01:00)
- **Phase:** Post-M5 Interaction Polish
- **Prompt (verbatim):**
  > on the notification box, also add the left border change to the hover state too
- **Intent:** Reveal the left sky accent bar on hover for unselected Notification Inbox items (matching the active item's left bar with zero layout shift).
- **AI Output Summary:**
  - Updated `InboxViewComponent` (`inbox-view.component.ts`) to always render the `absolute inset-y-0 left-0 w-0.5` accent bar with `bg-sky-500` when selected and `bg-transparent group-hover:bg-sky-500/60 dark:group-hover:bg-sky-400/60` on hover.

---

## Prompt #022 — Severity-Colored Left Border on Notification Inbox Items
- **Timestamp:** 2026-12-08 12:54 (+01:00)
- **Phase:** Post-M5 Visual Consistency Polish
- **Prompt (verbatim):**
  > the side border should reflect the level (medium, high, etc)
- **Intent:** Color-code each Notification Inbox item's left accent bar by its event severity (`critical` rose, `high` amber, `medium` sky, `low` slate) consistent with Alert Rules and World Events, with subtle resting visibility, crisp hover highlight, and full selected prominence.
- **AI Output Summary:**
  - Reused `severityAccentBarClass()` from `ui-helpers.ts` in `InboxViewComponent` (`inbox-view.component.ts`) on the `w-[3px]` left border (`opacity-100` when selected, `opacity-30 group-hover:opacity-85` on hover).

---

## Prompt #023 — Per-User Persisted Light/Dark Theme Preference
- **Timestamp:** 2026-12-08 12:56 (+01:00)
- **Phase:** Post-M5 Multi-User Personalization
- **Prompt (verbatim):**
  > save the light/dark mode setting for each user
- **Intent:** Persist each user's Light/Dark theme preference in SQLite so signing in or switching demo personas automatically restores that user's chosen theme.
- **AI Output Summary:**
  - Extended `AuthUser` in `@world-alert/shared` with `theme?: 'dark' | 'light'` and added `UpdatePreferencesDto`.
  - Added `users.theme` column (plus safe additive migration for existing SQLite DBs) and `PATCH /api/auth/preferences` (`StrictAuthGuard`) in `AuthController`/`AuthService`.
  - Updated Angular `AppStateService`, `AuthService`, `LoginViewComponent`, and `AppComponent` to apply `user.theme` on sign-in, persona switch, and reload, and persist toggles via `PATCH /api/auth/preferences` while keeping `localStorage` synced to prevent reload FOUC. Added Jest + Karma tests verifying per-user theme isolation.

---

## Prompt #024 — Adopting Zard UI Tooltips Across All Views
- **Timestamp:** 2026-12-08 12:59 (+01:00)
- **Phase:** Post-M5 Component Standardization & Usability Polish
- **Prompt (verbatim):**
  > use the zard tooltip solution where applicable and search for other useful areas wher it can be used
- **Intent:** Replace every native HTML `title` attribute with Zard UI's `[zTooltip]` directive and surface contextual tooltips on icon-only buttons, status indicators, and operational controls across all views.
- **AI Output Summary:**
  - Installed `tooltip` (`ZardTooltipImports`) via `zard-cli` and caught 3 generated-code issues before wiring (`CV-031`): (1) Angular 20 `DOCUMENT` import from `@angular/core` fixed to `@angular/common` for Angular 19.2; (2) animation selector mismatch (`data-[state=opened]` vs `state.set('open')`) fixed to `data-[state=open]`; (3) dark-mode palette and `pointer-events-none` refined for crisp obsidian styling without intercepting hover events.
  - Replaced 100% of native `title` attributes and added purposeful `[zTooltip]` hints across `AppComponent` (sidebar persona switcher, theme toggle, sign out, live SSE pill, unread/failed badges, Sync button), `LoginViewComponent` (theme toggle), `AppConfirmDeleteComponent` (all delete buttons), `RulesViewComponent` (channel chips, active/paused switch, duplicate/edit buttons, cooldown explanation, dry-run refresh), `ChannelsViewComponent` (Sandbox/Live mode, Test/Configure buttons, channel switch), `InboxViewComponent` (unread dot, Mark all read), `EventsFeedComponent` (Tsunami Flag, Source link), and `AdminViewComponent` (Poll All Feeds, Auto-Poll status, Retry All Failed, Export CSV, Inspect, Retry).

---

## Prompt #025 — Refreshing Documentation, README & Live Screenshots
- **Timestamp:** 2026-12-08 13:08 (+01:00)
- **Phase:** Final Documentation & Visual Evidence Sync
- **Prompt (verbatim):**
  > update the docs, readme to reflect the latest features and screenshots
- **Intent:** Re-capture fresh `1440×900` screenshots showcasing all shipped UI/UX features (multi-user auth, 3 live feeds + auto-poll, per-channel health, dark-mode Email preview, severity-colored inbox borders, Quick Templates, Region Filter, tooltips, Light Mode) and synchronize `README.md`, `docs/02-architecture.md`, `docs/01-problem-framing.md`, and `docs/ai-process/prompt-log.md`.
- **AI Output Summary:**
  - Re-captured and visually verified all 6 updated application screenshots (`01-user-rules.png` through `06-light-mode-rules.png`, alongside `00-demo-login.png`) at `1440×900` against the running Angular + NestJS stack.
  - Updated `docs/02-architecture.md` ER diagram (`USERS`, `SESSIONS`, `users.theme`, `alert_rules.region_filter`, `deliveries.read_at`), complete REST + SSE API surface (`/api/auth/*`, `/api/events/stream`, `/api/deliveries/*/read`, `/api/admin/sources/*`, `/api/admin/deliveries/retry-all`, `/api/admin/rules/:id/toggle`), and Angular 19 + 14 Zard UI components architecture.
  - Added Section 5 (*Post-MVP Evolution*) to `docs/01-problem-framing.md` preserving the original M1 framing while documenting promoted v2 features, and refreshed `README.md` highlights, screenshot captions, and exact test counts (`23` Jest + `20` Karma).

---

## Prompt #026 — Darker Modal Backdrop
- **Timestamp:** 2026-12-08 13:10 (+01:00)
- **Phase:** Post-M5 Visual Polish
- **Prompt (verbatim):**
  > for modals make the backdrop darker
- **Intent:** Increase modal backdrop opacity so dialogs stand out clearly against the workspace in both Light and Dark themes.
- **AI Output Summary:**
  - Updated `DIALOG_BACKDROP_CLASSES` in `apps/web/src/app/shared/components/dialog/dialog.variants.ts` from `bg-black/10` to `bg-black/60 dark:bg-black/75` (preserving `supports-backdrop-filter:backdrop-blur-xs`), applying consistently across every declarative and service-opened Zard modal.
  - Verified live rendered backdrop in Chrome (`02-rule-builder-dryrun.png`), clean production build, and passing Karma test suite (`20/20`).

---

## Prompt #027 — Runtime Console & Network Error Audit
- **Timestamp:** 2026-12-08 13:15 (+01:00)
- **Phase:** Post-M5 Runtime Reliability Audit
- **Prompt (verbatim):**
  > check for runtime console errors and fix where possible.
  > e.g.: I've got the following for notification inbox:
  > Error: A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received
- **Intent:** Identify the root cause of the reported inbox console error and systematically audit every route and interaction in live Chrome for any app-originated console errors, uncaught exceptions, or failed network requests.
- **AI Output Summary:**
  - Confirmed the reported `message channel closed before a response was received` error originates from a Chrome browser extension's `chrome.runtime.onMessage` listener (not from WorldPulse's code, which emits 0 console/network errors on `/inbox` in clean Chrome).
  - Ran a full headless Chrome CDP runtime audit (`Runtime.consoleAPICalled`, `Runtime.exceptionThrown`, `Log.entryAdded`, `Network.responseReceived`, `Network.loadingFailed`) across `/login`, `/rules`, `/inbox`, `/events`, `/channels`, `/admin`, modals, `<z-select>` dropdowns, tooltips, persona switching, and Sign Out.
  - Caught and fixed a real `401 Unauthorized` console error during Sign Out (`CV-032`): `AuthService.logout()` previously cleared `this.token()` before invoking `POST /api/auth/logout`, stripping the Bearer header. Reordered revocation before local session cleanup, skipped redundant server revocation on expired-401 sign-outs, added a Karma regression test (`21/21` passing), and verified **0 console/network errors** across the entire re-run.

---

## Prompt #028 — Workspace-Wide TypeScript & IDE `tsserver` Error Audit
- **Timestamp:** 2026-12-08 13:26 (+01:00)
- **Phase:** Post-M5 Type-Safety & Monorepo Hygiene
- **Prompt (verbatim):**
  > there are typescript check errors in the codebase, check and fix them
- **Intent:** Audit every TypeScript file and `tsconfig` across the monorepo (including `tsserver` and Angular strict template checks from workspace root) and eliminate all TypeScript errors.
- **AI Output Summary:**
  - Ran `tsserver`, TypeScript Compiler API from workspace root, Angular `performCompilation` with `extendedDiagnostics`, and `--noUnusedLocals --noUnusedParameters` across all 154 `.ts` files (`CV-033`).
  - Added `packages/shared/tsconfig.json` (fixing 4 ES5-fallback `TS2339` errors in `packages/shared/src/constants.ts`), added `"typeRoots": ["./node_modules/@types"]` to `apps/api/tsconfig.json` and `apps/web/tsconfig.json` (fixing 115 Jest + 78 Jasmine root-resolution errors), removed the accidental circular `"world-alert-platform": "file:../.."` dependency & junctions in `apps/api` and `packages/shared`, cleaned up 2 `TS6133` unused-local errors in `select.component.ts`, and added a root `npm run typecheck` script.
  - Verified 0 TypeScript errors across all 154 files, 0 Angular template errors, `23/23` Jest tests, `21/21` Karma tests, and clean production builds.

---

## Prompt #029 — Theme-Aligned Slack Block Kit & Webhook JSON Preview Cards
- **Timestamp:** 2026-12-08 13:34 (+01:00)
- **Phase:** Post-M5 Dual-Theme Visual Consistency
- **Prompt (verbatim):**
  > in notification inbox the #world-alerts has the same style in dark/light mode
- **Intent:** Replace hardcoded dark-only colors on the Slack Block Kit (`#world-alerts`) and Webhook JSON preview cards in `NotificationPreviewComponent` with semantic theme tokens so all three payload preview formats adapt cleanly to both Light and Dark modes.
- **AI Output Summary:**
  - Updated `@case ('slack_blocks')` and `@default` (Webhook JSON) in `apps/web/src/app/shared/ui/notification-preview.component.ts` to use semantic surface/text tokens (`bg-card dark:bg-background/60`, `bg-surface-subtle`, `border-border`, `text-foreground`, `text-muted-foreground`), reusable `<app-badge tone="neutral">` pills, and `<a z-button zType="outline" zSize="xs">` action links.
  - Verified with `npm run typecheck`, `npm run build:web`, and `npm run test:web` (`21/21` passing).

---

## Prompt #030 — Replacing Custom Toasts with Zard UI Sonner
- **Timestamp:** 2026-12-08 13:38 (+01:00)
- **Phase:** Post-M5 Component Library Standardization
- **Prompt (verbatim):**
  > use zard sonner for all appearing notifications
- **Intent:** Replace the hand-rolled toast notification stack with Zard UI's `<z-sonner>` (`ngx-sonner`) component and `ZardSonnerService` for all toast notifications across the application.
- **AI Output Summary:**
  - Installed `sonner` via `zard-cli` (`ngx-sonner@3.1.0` + `shared/components/sonner/`) and resolved two Angular 19 / Lucide v1 compatibility issues caught during pre-wiring audit (`CV-034`): `Directionality.valueSignal()` → `toSignal(directionality.change, ...)` and `lucideLoader2` → `lucideLoaderCircle`.
  - Mounted `<z-sonner [theme]="state.theme()" position="top-right" [richColors]="true" [closeButton]="true" [duration]="4500" />` at the root of `AppComponent` (above modals via native top-layer popover) and removed the custom toast stack.
  - Updated `AppStateService.notify()` / `dismissToast()` to dispatch through `ZardSonnerService` (supporting `success`, `error`, `warning`, `info`), added a Karma unit test (`22/22` passing), and verified clean `npm run typecheck` + `npm run build:web`.

---

## Prompt #031 — Bottom-Right Sonner Placement & Inside-Right Close Button
- **Timestamp:** 2026-12-08 13:44 (+01:00)
- **Phase:** Post-M5 Notification UX Polish
- **Prompt (verbatim):**
  > the close button should be inside the sonner item at the right, and the sonner items should be opened at the bottom right of the page
- **Intent:** Anchor all Sonner toasts at the bottom-right corner and move the dismiss button cleanly inside the right edge of each toast item (instead of floating outside the top-left corner).
- **AI Output Summary:**
  - Updated `<z-sonner>` in `apps/web/src/app/app.component.ts` to `position="bottom-right"`.
  - Styled `z-sonner [data-sonner-toaster] [data-sonner-toast][data-styled='true']` and `[data-close-button]` in `apps/web/src/app/shared/components/sonner/sonner.component.ts` to reserve right padding (`padding-inline-end: 36px`), center the close button inside the right edge (`inset-inline-end: 10px; top: 50%; transform: translateY(-50%)`), and inherit each rich-color toast's text color with a subtle hover tint.
  - Verified live in Chrome screenshot, `npm run build:web`, and `npm run test:web` (`22/22`).

---

## Prompt #032 — Full-Stack Code Quality, Security & Best-Practices Review
- **Timestamp:** 2026-12-08 13:52 (+01:00)
- **Phase:** Post-M5 Senior Code Review & Hardening
- **Prompt (verbatim):**
  > review the codebase (also check against code quality, best practices) and fix if applicable
- **Intent:** Perform a comprehensive backend + frontend review against security, concurrency, Angular 19/Signals best practices, and maintainability, fixing every concrete issue found.
- **AI Output Summary:**
  - Audited NestJS services, adapters, guards, and Angular views/services, identifying and fixing 8 concrete issues (`CV-035`): outbound webhook SSRF redirect blocking (`redirect: 'error'`) & CGNAT IPv4 range, `markRead` orphaned-rule ownership check & cross-user channel dispatch guard, atomic SQLite channel-delete transaction & pausing rules with 0 remaining channels, `simulateEvent` input + `http(s)` URL validation & `autoPollInFlight` concurrency guard, `RulesViewComponent` dry-run preview sequence guard (`previewSeq`) + memoized `channelMap`, `LoginViewComponent` `computed()` accounts & protocol-relative open-redirect guard, CSV formula-injection neutralization in `exportAuditCsv()`, `takeUntilDestroyed()` router cleanup in `AppStateService`, and `safeExternalUrl()` UI helper.
  - Added Jest + Karma regression tests (`24/24` Jest, `23/23` Karma) and verified `npm run typecheck`, `npm run build:api`, and `npm run build:web`.








