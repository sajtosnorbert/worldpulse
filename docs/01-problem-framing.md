# Problem Framing & Requirements Analysis

## 1. Original Brief (Verbatim)

> *"We want users to be able to set up alerts so they get notified when something important happens in the world — like breaking news, market movements, natural disasters, that kind of thing. Should work for both email and Slack. Make it flexible enough that we can add more channels later. We need an admin view too."*

---

## 2. Ambiguity Deconstruction & Questions for the Product Manager

In a real product discovery session, I would clarify the following questions with the PM before locking down a long-term roadmap. For this 8-hour delivery, each question is paired with an explicit **working assumption** so engineering can move forward safely.

| # | Open Question for PM | Working Assumption (MVP) |
|---|---|---|
| 1 | **What defines "something important"?** Is it editorial curation, threshold rules (e.g., M5.0+ quake, >5% market drop), or AI classification? | **Rule-based + normalized severity:** Events carry a category (`natural_disaster`, `market_movement`, `breaking_news`), a normalized severity (`low`, `medium`, `high`, `critical`), searchable text, and optional numeric metrics (`magnitude`, `percentChange`). Users define importance via rules. |
| 2 | **Which external data providers do we have licenses/budgets for?** | Zero paid API keys required to run the MVP. Use **1 live keyless source** (USGS Earthquake GeoJSON API) plus a **built-in Event Simulator** (and structured fixtures) covering breaking news, market movements, and natural disasters. |
| 3 | **How quickly must notifications arrive, and how do we prevent alert fatigue?** | Near-real-time on ingestion/simulation, paired with **event deduplication** `(source, externalId)`, **delivery idempotency** `(ruleId, eventId, channelId)`, and per-rule **cooldown** windows (`cooldownMinutes`). |
| 4 | **What does "email and Slack, plus future channels" require operationally?** | Both **backend pluggability** (`NotificationChannelAdapter` + `ChannelRegistry`) and **frontend pluggability** (schema-driven dynamic channel configuration forms rendered from backend metadata). Include a 3rd `Webhook` channel as concrete proof. |
| 5 | **Who is the Admin and what jobs do they need to perform?** | An internal operator who monitors ingestion & delivery health, investigates/retries failed deliveries, tests the pipeline with simulated events, and can flip a **per-channel kill switch** during downstream outages (e.g., Slack rate-limiting or SMTP failure). |
| 6 | **Are notifications per-user or workspace-wide, and what auth system exists?** | Alerts belong to users (`userId`), with an Admin role able to inspect global operations. Full OAuth/SSO is out of scope for MVP; use seeded demo accounts with an explicit User/Admin view switcher and isolated `/api/admin/*` routes. |
| 7 | **Can reviewers test Email and Slack without configuring real credentials?** | Yes. Channels default to **Sandbox/Capture mode** so every rendered Email and Slack Block Kit message is persisted and inspectable directly in the UI, while real SMTP/Slack Webhook delivery works automatically when live credentials/URLs are provided. |

---

## 3. Personas & Core User Journeys

### Persona A: End User ("Analyst / Subscriber")
1. **Configure notification channels:** Adds an email address, a Slack Incoming Webhook (or sandbox destination), or a generic Webhook URL, and verifies it with a **Send Test** button.
2. **Create & verify an alert rule:** Selects category, minimum severity, optional keywords (e.g. `tsunami`, `NVDA`, `Fed`), optional numeric threshold (e.g. `magnitude >= 5.0` or `abs(percentChange) >= 4%`), cooldown window, and target channels. Uses **"Test against recent events"** before saving to verify the rule isn't too noisy or too strict.
3. **Manage rules:** Searches, filters, pauses/resumes, edits, or deletes rules.
4. **Inspect received alerts:** Opens the Notification Inbox to review triggered alerts and inspect rendered Email & Slack Block Kit payloads.

### Persona B: Operations Admin
1. **Monitor pipeline health:** Views operational KPIs (active rules, ingested events, delivery success rate, failed/retrying counts).
2. **Trigger ingestion or simulate incidents:** Polls the live USGS feed on demand or injects a simulated world event (preset or custom) to verify end-to-end routing.
3. **Mitigate downstream outages:** Flips a global **Channel Kill Switch** (e.g. disables Slack delivery globally) while preserving user configurations.
4. **Triage & recover failures:** Filters the Delivery Audit Log by status (`sent`, `failed`, `retrying`, `suppressed`), inspects failure reasons, and triggers **1-click Retry**.

---

## 4. MVP Scope vs. Explicit Non-Goals

### In Scope (Committed Deliverables)
- End-to-end event pipeline: Ingest → Normalize → Deduplicate → Match Rules → Cooldown Check → Deliver (with retry & audit log).
- Live keyless USGS Earthquake ingestion + Admin Event Simulator (covering all 3 categories from the brief).
- Rule CRUD + Dry-run preview against recent events.
- Pluggable backend `ChannelRegistry` (`email`, `slack`, `webhook`) + schema-driven Angular channel configuration forms.
- Sandbox/Capture delivery mode with rich Email & Slack Block Kit visual previews + optional live Slack webhook / SMTP delivery.
- Admin Operations Dashboard (KPIs, source polling/simulation, channel kill switches, delivery audit log with retry).
- Unit tests (matcher, dedup, cooldown, channel validation/contracts) and frontend tests.

### Explicit Non-Goals (Deferred with Clear Scaling Path)
- **User registration / OAuth2 / JWT token management:** Replaced by seeded demo user + Admin role header/switcher (`ADR-004`).
- **Paid news/market APIs (Bloomberg, NewsAPI, Polygon):** Replaced by live USGS + Event Simulator (`ADR-002`).
- **External message queues (Kafka/SQS/BullMQ+Redis):** Replaced by SQLite delivery log + in-process retry worker (`ADR-003`).
- **Quiet hours / timezone digests / multi-tenant billing:** Good v2 roadmap items; excluded to protect quality within the 8-hour budget.

---

## 5. Post-MVP Evolution (v2 Enhancements)

After completing the core 8-hour MVP milestones (M1–M5), an iterative product review promoted several high-value capabilities while keeping zero external setup and zero paid API keys (documented in [ADR-005](decisions/ADR-005-multi-user-demo-auth-and-live-feeds.md)):
- **Multi-User Demo Authentication & Personalization:** Added SQLite-backed sessions (`/login` with pre-filled credentials + 1-click persona cards for **Alex Rivera**, **Maya Chen**, and **Ops Admin**), strict per-user data isolation, enforced `403` RBAC on `/api/admin/*`, and per-user persisted Light/Dark theme (`PATCH /api/auth/preferences`).
- **Live Keyless Feeds Across All 3 Brief Categories + Auto-Poll + SSE:** Expanded beyond USGS Earthquakes to add live keyless **BBC World News RSS** (`breaking_news`) and **CoinGecko Markets with Binance fallback** (`market_movement`), scheduled background auto-polling, and real-time **Server-Sent Events** (`GET /api/events/stream`).
- **Analyst & Operator Workflow Upgrades:** Added rule Quick Templates, rule cloning, optional **Region/Location filtering**, per-channel delivery health & rule-dependency delete warnings, Inbox search/channel filtering/unread tracking/severity-colored left borders, and Admin cross-user rule pause/resume, `Retry All Failed`, and CSV audit export.
- **UI Polish & Component Standardization:** Migrated to lazy-loaded URL routes, standardized all controls on 14 Zard UI primitives (including zero-CLS `<z-skeleton>` placeholders and `[zTooltip]`), aligned dark-mode Email/Slack previews, and verified full keyboard & pointer-cursor accessibility.
