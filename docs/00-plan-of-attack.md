# Plan of Attack — World Event Alerting Platform

> **Status:** Committed prior to writing any application code (Milestone 0)  
> **Time Budget:** Max **8 hours** of focused execution (within the suggested 24-hour window)  
> **Primary Emphasis:** Frontend UX & architecture (Angular + Tailwind CSS + Zard UI), backed by a clean, modular, well-tested NestJS API  
> **Guiding Principle:** *"A partial but well-reasoned solution beats a complete but undocumented one."*

---

## 1. Starting Point: The Brief

> *"We want users to be able to set up alerts so they get notified when something important happens in the world — like breaking news, market movements, natural disasters, that kind of thing. Should work for both email and Slack. Make it flexible enough that we can add more channels later. We need an admin view too."*

### Core Ambiguities We Must Resolve Before Building
1. **What counts as "something important"?** No definition of categories, severity levels, thresholds, or noise control.
2. **Where does the data come from?** No feeds, APIs, or ingestion cadence are specified.
3. **What does "flexible enough to add more channels later" require?** Needs clean backend extensibility *and* a frontend that does not hardcode channel configuration forms.
4. **What should the Admin View actually do?** No personas, permissions, or operational workflows are specified.
5. **What happens on failure or spam?** No requirements for deduplication, cooldowns, retries, or delivery visibility.

---

## 2. Technology Choices & Rationale

- **Language:** TypeScript end-to-end
- **Backend:** Node.js (v25.7) + NestJS + SQLite (file-backed, zero external DB setup for reviewers) + Jest
- **Frontend:** Angular (standalone + Signals) + Tailwind CSS + Zard UI (`@ngzard/ui`)
- **Why this stack?** It matches my core engineering strengths so I can **critically audit AI-generated code** rather than accepting plausible-looking output in an unfamiliar stack.

---

## 3. Planned Deliverables (Scoped to 8 Hours)

### A. Process & Design Artifacts (Primary Evaluation Evidence)
1. **Plan of Attack** (`docs/00-plan-of-attack.md`) — this document, committed before code.
2. **Problem Framing & Scope** (`docs/01-problem-framing.md`) — assumptions, open questions for the PM, MVP scope vs. explicit Non-Goals.
3. **Architecture & Data Model** (`docs/02-architecture.md`) — pipeline diagram (`Ingest -> Normalize -> Deduplicate -> Match -> Cooldown -> Deliver`), schema, API contracts, and channel plugin architecture.
4. **Architecture Decision Records** (`docs/decisions/ADR-001` through `ADR-004`) — concrete trade-offs and rejected alternatives.
5. **AI Process Trail:**
   - Full raw prompt history (`docs/ai-process/prompt-log.md`)
   - Critical validation & rejection log (`docs/ai-process/critique-and-validation.md`)
   - Scratch notes & verification screenshots (`docs/ai-process/scratch/`, `docs/ai-process/screenshots/`)

### B. Working Application (Evidence of the Design)
1. **NestJS Backend (`apps/api`):**
   - **Event Ingestion & Normalization:** 1 live, keyless public source (**USGS Earthquake GeoJSON API**) + **Event Simulator** (for deterministic testing/demo of Breaking News, Market Movements, and Natural Disasters) + `(source, externalId)` deduplication.
   - **Alert Rules & Matching Engine:** Rule CRUD (category, minimum severity, keywords, numeric thresholds, cooldown) + **Dry-Run Preview endpoint** (`POST /api/rules/preview`) so users can test rules against recent events before saving.
   - **Pluggable Channel Architecture:** `NotificationChannelAdapter` interface + `ChannelRegistry` with **Email**, **Slack**, and a 3rd **Webhook** adapter proving extensibility without modifying core logic. Each adapter exposes a declarative **configuration schema** consumed by the frontend. Default **Sandbox/Capture mode** (zero API keys needed) with optional live SMTP / Slack Webhook delivery.
   - **Reliable Delivery Pipeline:** Idempotent delivery log `(ruleId, eventId, channelId)`, cooldown enforcement, retryable failure handling, and manual retry endpoint.
   - **Admin Operations API:** System KPIs, source polling & simulation triggers, per-channel kill switch, and filterable delivery audit log.
   - **Automated Tests:** Jest unit tests for rule matching, deduplication, cooldowns, and channel contract/validation tests.

2. **Angular + Tailwind + Zard UI Frontend (`apps/web`) — Stronger Focus:**
   - **App Shell:** Clean operational layout with instant **User / Admin View** switcher (role boundary documented in ADR-004).
   - **User Workspace:**
     - Alert Rules management (filter, search, toggle active/paused, edit/delete).
     - **Interactive Alert Rule Builder:** category cards, severity selector, keyword chips, threshold & cooldown controls, live human-readable rule summary, and **"Test against recent events"** dry-run preview.
     - **Schema-Driven Channel Configurator:** dynamically renders configuration inputs & validation from backend channel schemas (proving frontend extensibility too) + "Send Test" action.
     - **Notification Inbox & Message Preview:** inspect rendered **Email** and **Slack Block Kit** notifications captured in Sandbox mode.
   - **Admin Operations Dashboard:**
     - Operational KPI cards (active rules, events ingested, delivery success rate, failed/retrying deliveries).
     - **Event Sources & Simulator:** trigger live USGS poll or inject preset/custom world events with 1 click.
     - **Channel Control Center:** global per-channel **Kill Switch** (disable/enable delivery for a channel without deleting user rules).
     - **Delivery Audit Log:** filter by status/channel, inspect failure reasons, and trigger 1-click **Retry**.

### C. Explicit Non-Goals (Consciously Deferred for 8h Scope)
- Full OAuth2 / JWT user registration flow (replaced by seeded demo user + Admin/User role switcher, with `/api/admin/*` route separation).
- Distributed message broker (Kafka/RabbitMQ) or horizontal worker fleet (replaced by SQLite delivery log + in-process retry worker; scaling path documented in ADR).
- Paid market/news API subscriptions (covered via keyless USGS live feed + Event Simulator).

---

## 4. Execution Order & Time Allocation (8 Hours Total)

| Milestone | Timebox | Focus | Target Commit |
|---|---|---|---|
| **M0 — Setup & Plan** | 0:00 – 0:45 | Git init, folder structure, Plan of Attack, prompt & critique tracking | `docs: establish plan of attack and AI process tracking` |
| **M1 — Framing & Architecture** | 0:45 – 1:45 | Problem framing, assumptions, architecture doc, ADR-001 to ADR-004 | `docs: add problem framing, architecture, and ADRs` |
| **M2 — NestJS Backend** | 1:45 – 3:45 | Core domain, USGS + Simulator, rule matcher, channel registry, delivery log, Jest tests, seed data | `feat(api): ...` (2 focused commits) |
| **M3 — Angular + Zard UI** | 3:45 – 6:30 | App shell, User Alert Builder + Schema-driven Channels + Inbox Preview, Admin Ops Dashboard + Simulator | `feat(web): ...` (3 focused commits) |
| **M4 — Critical AI Audit** | 6:30 – 7:30 | Security/SSRF checks, dedup/cooldown edge cases, external API failure handling, UI state/a11y audit, FE tests | `fix(audit): ...` |
| **M5 — Submission Polish** | 7:30 – 8:00 | Screenshots, Reviewer Guide in `README.md`, clean run check, prompt log audit | `docs: finalize README, reviewer guide, and verification screenshots` |

### Why This Order?
1. **Scope before code (M0–M1):** Prevents AI from generating speculative boilerplate before boundaries and data contracts are clear.
2. **Contracts & tested core before UI (M2):** Gives the Angular frontend a real, deterministic API (including dry-run preview and channel schemas) instead of throwaway mock JSON.
3. **Frontend gets the largest timebox (M3):** Matches the chosen emphasis and turns an abstract brief into a self-explanatory interactive product.
4. **Dedicated Audit Phase (M4):** Ensures critical verification is a first-class step, not an afterthought squeezed into the last 5 minutes.

---

## 5. Risks & Mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Native SQLite bindings (`better-sqlite3`) failing to compile on Windows + Node 25 | High | Verify Node 25 built-in `node:sqlite` or pure-JS fallback before choosing ORM/driver (record in ADR-001). |
| Zard UI CLI / Tailwind v4 / Angular version mismatch | Medium | Verify exact CLI setup & Angular version compatibility before scaffolding `apps/web`; log any manual adjustments. |
| Scope creep in UI styling or extra event sources | High | Strict adherence to 1 live keyless source (USGS) + Simulator; timebox each milestone. |
| AI-generated tests only asserting happy paths | High | Manually inspect generated tests and add targeted edge-case tests in M2 and M4. |
