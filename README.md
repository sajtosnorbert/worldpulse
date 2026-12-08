# WorldPulse — World Event Alerting Platform

> **Assignment:** Feature Design & Build from a Vague Brief (Sonrisa)  
> **Stack:** TypeScript · NestJS · SQLite (`node:sqlite`) · Angular 19 (Standalone + Signals) · Tailwind CSS v4 · Zard UI (`zard-cli`)  
> **Scope:** 8-hour focused build with a stronger frontend emphasis and full process documentation.

---

## Start Here for Reviewers (Process Artifacts First)

Per the assignment brief, **how this solution was scoped, directed, challenged, and validated** is the core submission. Start with these documents in order:

1. **[Plan of Attack (`docs/00-plan-of-attack.md`)](docs/00-plan-of-attack.md)** — Committed *before* any application code (`d9d8357`). Defines deliverables, 8-hour milestone plan, explicit non-goals, and upfront risks.
2. **[Problem Framing & Scope (`docs/01-problem-framing.md`)](docs/01-problem-framing.md)** — Deconstructs the 4-sentence PM brief into open questions, working assumptions, personas, and MVP boundaries.
3. **[Architecture & Data Model (`docs/02-architecture.md`)](docs/02-architecture.md)** — End-to-end event pipeline, SQLite schema, REST API surface, and backend + frontend pluggable channel design.
4. **[Architecture Decision Records (`docs/decisions/`)](docs/decisions/)**
   - [ADR-001: Tech Stack & Zero-Setup `node:sqlite`](docs/decisions/ADR-001-tech-stack-and-sqlite.md)
   - [ADR-002: Defining "Something Important" & Hybrid Event Sources](docs/decisions/ADR-002-importance-model-and-event-sources.md)
   - [ADR-003: Pluggable Channel Registry, Schema-Driven UI & Delivery Guarantees](docs/decisions/ADR-003-channel-extensibility-and-delivery-guarantees.md)
   - [ADR-004: Auth Boundary & Admin Operations Scope](docs/decisions/ADR-004-auth-boundary-and-admin-scope.md)
   - [ADR-005: Multi-User Demo Auth, Live Keyless Feeds & SSE Streaming](docs/decisions/ADR-005-multi-user-demo-auth-and-live-feeds.md)
5. **[AI Critique, Verification & Course-Correction Log (`docs/ai-process/critique-and-validation.md`)](docs/ai-process/critique-and-validation.md)** — **35 concrete verification entries (CV-001 to CV-035)** documenting real bugs, deprecated packages, SSRF bypasses, live USGS/BBC/CoinGecko preflights, NestJS DI & dev-runner crashes, shared-contract extraction, Chrome DevTools a11y/CLS, runtime console, workspace TypeScript & full-stack security/code-quality audits, badge alignment, full Zard UI standardization (including zero-layout-shift `<z-skeleton>` placeholders, `[zTooltip]`, `<z-sonner>` toast notifications, dark-mode-aligned controls, transition-stability fixes, lazy-loaded URL routing, pointer cursors, and multi-user RBAC), a human-directed UX/visual overhaul, and a full-stack deduplication review.
6. **[Complete Prompt History (`docs/ai-process/prompt-log.md`)](docs/ai-process/prompt-log.md)** — Verbatim log of prompts with intent, outputs, and steering notes.
7. **[Scratch & Empirical Preflight Evidence (`docs/ai-process/scratch/`)](docs/ai-process/scratch/)** — Runtime `node:sqlite` + live USGS GeoJSON inspection script and captured real API sample.

---

## Key Product & Architectural Highlights

- **Full-Stack Channel Extensibility (`Email`, `Slack`, + `Generic Webhook` proof):**
  - Backend uses NestJS multi-provider DI (`CHANNEL_ADAPTERS` → `ChannelRegistryService`).
  - Each adapter declares its own `configSchema: ChannelConfigField[]`.
  - Angular renders channel configuration forms **dynamically from the backend schema** (`SchemaChannelFormComponent`), so adding SMS, Teams, or PagerDuty requires zero frontend form rewrites.
- **Interactive Rule Builder with Quick Templates, Region Filter & Dry-Run Preview:**
  - Live human-readable rule summary, 1-click quick templates, rule cloning, optional **Region/Location filter**, and non-destructive dry-run matching (`POST /api/rules/preview`) showing *which* stored world events match and *why*.
- **Zero-Friction Sandbox Mode + Theme-Aligned Previews (Optional Live Delivery):**
  - Works immediately with **zero API keys or SMTP credentials** — rendered **Email** (adapting cleanly to both Dark & Light themes) and **Slack Block Kit** cards are captured and inspectable in the searchable, unread-tracked Notification Inbox with severity-colored left borders, while real Slack Webhook POSTs work in Live mode (with IPv4 + IPv6 SSRF protection) and `/channels` surfaces per-channel delivery health & rule-dependency delete warnings.
- **3 Live Keyless World Feeds + Scheduled Auto-Poll + Real-Time SSE + Simulator:**
  - Live keyless ingestion across **all 3 categories from the brief**: **USGS Earthquakes** (`natural_disaster`), **BBC World News RSS** (`breaking_news`), and **CoinGecko Markets with Binance fallback** (`market_movement`), paired with Admin-toggleable **Scheduled Auto-Poll**, **Server-Sent Events** (`GET /api/events/stream`) for automatic live UI updates, and a deterministic **Event Simulator**.
- **Multi-User Demo Authentication, Per-User Theme & Actionable Admin Console:**
  - Lightweight `/login` screen with pre-filled credentials and 1-click persona switching (**Alex Rivera**, **Maya Chen**, **Ops Admin**), strict per-user rule/channel/inbox isolation, SQLite-persisted per-user **Light/Dark theme** (`PATCH /api/auth/preferences`), role-guarded `/admin` route, cross-user **All Subscribers' Rules** oversight, global per-channel **Kill Switches**, and a searchable Delivery Audit Log with **1-click Retry**, **Retry All Failed**, and **CSV Export**.
- **Design System Polish & Zero-CLS UX:**
  - Lazy-loaded Angular Router pages (`/login`, `/rules`, `/channels`, `/inbox`, `/events`, `/admin`), standardized on **15 Zard UI primitives** (`alert`, `badge`, `button`, `checkbox`, `dialog`, `empty`, `input`, `input-group`, `select`, `skeleton`, `sonner`, `switch`, `table`, `textarea`, `tooltip`), geometry-matched `<z-skeleton>` loading placeholders (`CLS = 0.0000`), contextual `[zTooltip]` hints, theme-synced `<z-sonner>` toast notifications, and crisp Dark/Light interactive hover feedback.

---

## Live Verification Screenshots

### 0. Demo Sign-In & Multi-User Persona Switcher (`/login`)
![Demo Sign-In](docs/ai-process/screenshots/00-demo-login.png)

### 1. User Alert Rules Workspace (Live SSE, Unread Counter & Rule Cloning)
![User Alert Rules](docs/ai-process/screenshots/01-user-rules.png)

### 2. Alert Rule Builder (Quick Templates, Region Filter & Dry-Run Preview)
![Rule Builder Dry-Run](docs/ai-process/screenshots/02-rule-builder-dryrun.png)

### 3. Pluggable Channels & Per-Channel Delivery Health
![Channels and Delivery Health](docs/ai-process/screenshots/03-channels-test-preview.png)

### 4. Notification Inbox (Search, Unread State, Severity Borders & Dark-Mode Email Preview)
![Notification Inbox](docs/ai-process/screenshots/04-notification-inbox.png)

### 5. Admin Operations Console (3 Live Keyless Feeds, Auto-Poll, Kill Switches & Cross-User Rules)
![Admin Dashboard](docs/ai-process/screenshots/05-admin-dashboard.png)

### 6. Dual-Theme Support (Per-User Persisted Crisp Light Mode)
![Light Mode Alert Rules](docs/ai-process/screenshots/06-light-mode-rules.png)

---

## Quick Start (Zero External Setup)

### Prerequisites
- **Node.js 22.5+** (built-in `node:sqlite`; tested on Node `v25.7.0`)
- No Docker, no external database, and no API keys required.

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Start Backend & Frontend (2 terminals)
```bash
# Terminal 1 — NestJS API on http://localhost:3000/api (Swagger: /api/docs)
npm run dev:api

# Terminal 2 — Angular + Zard UI on http://localhost:4200
npm run dev:web
```

Open **http://localhost:4200** — you'll land on the pre-filled `/login` screen with 3 seeded demo accounts (or switch anytime from the sidebar footer):

| Persona | Email | Password | Role |
|---|---|---|---|
| **Alex Rivera** (Risk & Seismic Analyst) | `alex@worldpulse.dev` | `demo1234` | `user` |
| **Maya Chen** (Markets & Macro Desk) | `maya@worldpulse.dev` | `demo1234` | `user` |
| **Ops Admin** (Platform Operations) | `admin@worldpulse.dev` | `admin1234` | `admin` |

### 3. Run Automated Tests, Typechecks & Production Builds
```bash
# Workspace-wide TypeScript check across shared, API & Angular app/specs
npm run typecheck

# Backend: Jest unit, contract, SQLite pipeline, auth, theme prefs, security & NestJS DI tests (24 tests)
npm run test:api
npm run build:api

# Frontend: Karma/Jasmine component, guard, routing, theme, sonner, URL safety & skeleton tests (23 tests) + production build
npm run test:web
npm run build:web
```
