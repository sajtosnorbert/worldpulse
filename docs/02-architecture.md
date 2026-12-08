# System Architecture & Technical Design

## 1. High-Level Overview

The application is structured as a lightweight TypeScript monorepo with a shared contracts package:
- `packages/shared` (`@world-alert/shared`) — Single source of truth for domain models, constants/type guards, and REST request/response DTOs (dual CJS/ESM build)
- `apps/api` — **NestJS** REST API + ingestion/matching/delivery engine + SQLite (`node:sqlite`)
- `apps/web` — **Angular** (standalone components + Signals) + **Tailwind CSS v4** + **Zard UI** (`zard-cli`)

```mermaid
flowchart LR
    subgraph Sources["Event Sources (100% Keyless)"]
        USGS["USGS Earthquake API\n(Live GeoJSON)"]
        BBC["BBC World News\n(Live RSS XML)"]
        MKT["CoinGecko / Binance\n(Live 24h Markets)"]
        SIM["Event Simulator\n(News / Market / Disaster)"]
    end

    subgraph API["NestJS Backend (apps/api)"]
        AUTH["Demo Auth & RBAC\n(SQLite Sessions + Guards)"]
        ING["Ingestion, Scheduler\n& Normalizers"]
        DEDUP["Event Deduplication\n(source, externalId)"]
        MATCH["RuleMatcherService\n(Category, Severity, Keywords, Region, Metric)"]
        PIPE["Delivery Pipeline\n(Cooldown + Idempotency + Retry)"]
        SSE["RealtimeService\n(SSE /api/events/stream)"]
        REG["ChannelRegistry\n(Adapter + Config Schema)"]
        DB[("SQLite DB\n(node:sqlite)")]
    end

    subgraph Channels["Notification Adapters"]
        EM["EmailChannelAdapter\n(Sandbox / SMTP)"]
        SL["SlackChannelAdapter\n(Sandbox / Webhook Block Kit)"]
        WH["WebhookChannelAdapter\n(3rd Channel Proof)"]
    end

    subgraph UI["Angular + Zard UI (apps/web)"]
        LOGIN["Demo Login (/login)\n(Pre-filled + 1-Click Personas)"]
        USER["User Workspace\n(/rules, /channels, /inbox, /events)"]
        ADMIN["Admin Console (/admin)\n(KPIs + Live Feeds + Rules Oversight + Audit Log)"]
    end

    USGS & BBC & MKT & SIM --> ING
    ING --> DEDUP --> DB
    DEDUP --> MATCH --> PIPE --> REG
    REG --> EM & SL & WH
    PIPE --> DB
    PIPE --> SSE
    LOGIN --> AUTH
    USER <--> API
    ADMIN <--> API
    SSE -.-> USER & ADMIN
```

---

## 2. Core Event Processing Pipeline

```text
External/Simulated Event
  │
  ▼
1. Normalize into WorldEvent
   (source, externalId, category, severity, title, summary, region, metrics, occurredAt)
  │
  ▼
2. Event Deduplication
   UNIQUE(source, externalId) — duplicate polls are safely ignored
  │
  ▼
3. Rule Evaluation (RuleMatcherService — pure, unit-tested logic)
   Matches active rules by:
   - category (exact match or 'all')
   - severity >= rule.minSeverity
   - keywords (optional case-insensitive match across title/summary/region/tags; ANY keyword matches)
   - regionFilter (optional case-insensitive geo/location match across region/title/tags)
   - numeric metric threshold (optional: magnitude >= X or abs(percentChange) >= X)
  │
  ▼
4. Suppression & Guard Checks (per matched rule + channel)
   a) Global Channel Kill Switch disabled?  -> record status 'suppressed' (reason: channel_disabled_globally)
   b) User channel inactive?                -> skip
   c) Delivery idempotency (ruleId, eventId, channelId) already exists? -> skip
   d) Rule cooldown active (last sent within cooldownMinutes)? -> record status 'suppressed' (reason: cooldown_active)
  │
  ▼
5. Dispatch via ChannelRegistry
   - Adapter formats message (Email HTML/text, Slack Block Kit JSON, Webhook JSON)
   - Sandbox mode captures rendered payload cleanly; Live mode performs outbound HTTP/SMTP with URL/SSRF validation
   - On failure: mark 'failed' (with attemptCount, lastError, nextRetryAt) and expose 1-click Admin Retry
```

---

## 3. Data Model (SQLite)

```mermaid
erDiagram
    USERS {
        text id PK
        text email UK
        text password_hash
        text name
        text title
        text role
        text initials
        text theme
        text created_at
    }

    SESSIONS {
        text token PK
        text user_id FK
        text created_at
    }

    WORLD_EVENTS {
        text id PK
        text source
        text external_id
        text category
        text severity
        text title
        text summary
        text region
        text url
        text metrics_json
        text tags_json
        text occurred_at
        text ingested_at
    }

    USER_CHANNELS {
        text id PK
        text user_id FK
        text channel_type
        text label
        text config_json
        integer is_active
        text created_at
        text updated_at
    }

    ALERT_RULES {
        text id PK
        text user_id FK
        text name
        text category
        text min_severity
        text keywords_json
        text region_filter
        text metric_field
        real metric_min_value
        integer cooldown_minutes
        text channel_ids_json
        integer is_active
        text created_at
        text updated_at
    }

    DELIVERIES {
        text id PK
        text rule_id FK
        text event_id FK
        text user_channel_id FK
        text channel_type
        text status
        integer attempt_count
        text last_error
        text suppression_reason
        text rendered_payload_json
        text read_at
        text created_at
        text updated_at
        text sent_at
    }

    CHANNEL_SETTINGS {
        text channel_type PK
        integer globally_enabled
        text updated_at
    }

    SOURCE_RUNS {
        text id PK
        text source_name
        text status
        integer fetched_count
        integer inserted_count
        integer matched_deliveries
        text error_message
        text started_at
        text finished_at
    }

    USERS ||--o{ SESSIONS : holds
    USERS ||--o{ USER_CHANNELS : owns
    USERS ||--o{ ALERT_RULES : owns
    ALERT_RULES ||--o{ DELIVERIES : triggers
    WORLD_EVENTS ||--o{ DELIVERIES : causes
    USER_CHANNELS ||--o{ DELIVERIES : receives
```

**Key Constraints & Migrations:**
- `UNIQUE(email)` on `users` and Bearer token sessions in `sessions` isolate per-user rules, channels, inbox deliveries, and persisted Light/Dark theme (`users.theme`).
- `UNIQUE(source, external_id)` on `world_events` prevents duplicate ingestion across repeated polls.
- `UNIQUE(rule_id, event_id, user_channel_id)` on `deliveries` guarantees delivery idempotency even under retried processing.
- Safe additive schema migrations (`ALTER TABLE` checked via `PRAGMA table_info`) preserve existing local SQLite databases across upgrades (`region_filter`, `read_at`, `theme`).

---

## 4. Extensible Channel Architecture (Backend + Frontend)

Every notification channel implements a single TypeScript contract on the backend:

```ts
export interface ChannelConfigField {
  key: string;
  label: string;
  type: 'text' | 'email' | 'url' | 'select' | 'boolean';
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: Array<{ label: string; value: string }>;
  defaultValue?: string | boolean;
}

export interface ChannelTypeDescriptor {
  type: string;             // e.g. 'email', 'slack', 'webhook'
  displayName: string;      // e.g. 'Email', 'Slack', 'Generic Webhook'
  description: string;
  icon: string;
  supportsLiveMode: boolean;
  configSchema: ChannelConfigField[];
}

export interface NotificationChannelAdapter {
  readonly descriptor: ChannelTypeDescriptor;
  validateConfig(config: Record<string, unknown>): ValidationResult;
  renderPreview(event: WorldEvent, rule: AlertRule, config: Record<string, unknown>): RenderedNotification;
  send(event: WorldEvent, rule: AlertRule, config: Record<string, unknown>): Promise<SendResult>;
}
```

### How Adding a 4th Channel (e.g. SMS / Microsoft Teams) Works
1. Create a new class implementing `NotificationChannelAdapter` (typically ~60 lines).
2. Register it in `ChannelsModule` via the `CHANNEL_ADAPTERS` multi-provider token.
3. **Zero changes** required to `RuleMatcherService`, `DeliveriesService`, database schema, or the Angular Channel Configurator form — the UI automatically fetches `GET /api/channels/types` and renders the new channel's fields and validation.

---

## 5. REST API Surface

### Auth & Session Endpoints (`/api/auth/*`)
- `GET /api/auth/demo-accounts` — List seeded demo personas for `/login` quick-switch cards
- `POST /api/auth/login` — Authenticate with email/password and issue a SQLite-backed Bearer session token
- `GET /api/auth/me` — Return the authenticated user profile (including persisted `theme`)
- `PATCH /api/auth/preferences` — Persist per-user preferences (`theme`: `'dark' | 'light'`) in SQLite
- `POST /api/auth/logout` — Revoke the active session token

### User Endpoints (`/api/*`)
- `GET /api/channels/types` — Registered channel descriptors & form schemas (plus global kill-switch status)
- `GET /api/channels` (includes per-channel `health` summary & `activeRuleCount`) | `POST /api/channels` | `PATCH /api/channels/:id` | `DELETE /api/channels/:id`
- `POST /api/channels/:id/test` — Send a test notification through the selected channel
- `GET /api/rules` | `POST /api/rules` | `PATCH /api/rules/:id` | `DELETE /api/rules/:id` (supports `regionFilter`, keyword/metric filters, and cloning)
- `POST /api/rules/preview` — **Dry-run** an unsaved/edited rule against stored recent events
- `GET /api/events` — Browse recent world events (filterable by category & severity)
- `GET /api/events/presets` — Built-in incident simulator presets
- `GET /api/events/stream` — **Server-Sent Events (SSE)** stream broadcasting ingestion, delivery, rule, and channel-setting changes
- `GET /api/deliveries` — User's notification inbox & rendered Email/Slack/Webhook previews
- `PATCH /api/deliveries/:id/read` | `POST /api/deliveries/mark-all-read` — Per-delivery and bulk unread tracking

### Admin Endpoints (`/api/admin/*` — `AdminRoleGuard` enforced, `403` for non-admin)
- `GET /api/admin/overview` — KPI summary (active rules, total events, delivery counts by status, success rate, recent source runs, global channel settings, auto-poll config)
- `POST /api/admin/sources/:source/poll` — Trigger immediate live poll of `usgs_earthquake` (alias `usgs`), `bbc_world_news`, or `coingecko_markets`
- `POST /api/admin/sources/poll-all` — Poll all 3 live keyless world feeds in parallel
- `PATCH /api/admin/sources/auto-poll` — Toggle scheduled background auto-polling and configure interval
- `POST /api/admin/events/simulate` — Inject a simulated world event (preset or custom) through the full pipeline
- `PATCH /api/admin/channels/:type/toggle` — Global channel Kill Switch
- `GET /api/admin/deliveries` — Global filterable Delivery Audit Log
- `POST /api/admin/deliveries/:id/retry` | `POST /api/admin/deliveries/retry-all` — Retry a single failed delivery or bulk-retry all failed deliveries
- `GET /api/admin/rules` | `PATCH /api/admin/rules/:id/toggle` — Cross-user overview of all subscribers' rules with owner metadata and Admin pause/resume control

---

## 6. Frontend Architecture (`apps/web`)

Built with **Angular 19 Standalone Components + Signals + Lazy-Loaded Router + Tailwind CSS v4 + Zard UI (`zard-cli`)**:
- **Core Services, Auth & Realtime (`src/app/core/`):**
  - `AlertApiService` — Strongly typed HTTP client backed by `@world-alert/shared` contracts.
  - `AuthService` + `authInterceptor` + `authGuard`/`adminGuard`/`guestGuard` — Session restoration, Bearer token injection, 1-click demo persona switching, and per-user theme synchronization.
  - `AppStateService` — Reactive Signal state for user/admin data, `EventSource` SSE auto-refresh with live connection indicator, persisted per-user Dark/Light theme, and toast notifications.
- **Lazy-Loaded URL Routing (`src/app/app.routes.ts`):** Direct routes for `/login`, `/rules`, `/channels`, `/inbox`, `/events`, and `/admin` (root & wildcard redirect to `/rules`) with zero-flash reload sync.
- **Shared Zard UI Layer (`src/app/shared/components/`):**
  - 15 installed local Zard UI primitives: `alert`, `badge`, `button`, `checkbox`, `dialog`, `empty`, `input`, `input-group`, `select`, `skeleton`, `sonner` (`<z-sonner>` + `ZardSonnerService`), `switch`, `table`, `textarea`, and `tooltip` (`[zTooltip]`).
  - Domain shared components: `SchemaChannelFormComponent` (dynamic form renderer driven by `ChannelConfigField[]`), `NotificationPreviewComponent` (dark/light theme-aligned Email Message, Slack Block Kit, and Webhook JSON cards), `ViewSkeletonComponent` (geometry-matched `<z-skeleton>` loading placeholders achieving `CLS = 0.0000`), `ConfirmDeleteComponent`, and `AppBadgeComponent`.
- **Feature Views (`src/app/features/`):**
  - `auth/login-view/` — Pre-filled Demo Sign-In form + 1-click persona cards (`Alex Rivera`, `Maya Chen`, `Ops Admin`).
  - `user/rules/` — Searchable rule list (clone, pause/resume, delete) + split-pane **Alert Rule Builder** dialog with Quick Templates, optional **Region/Location filter**, live human-readable summary, and *Test against recent events* dry-run panel.
  - `user/channels/` — Dynamic **Schema-driven Channel Configurator**, per-channel delivery health (`activeRuleCount`, `sentCount`, `failedCount`, `lastDeliveryAt`), rule-dependency delete guard, and Send Test preview.
  - `user/inbox/` — Searchable & channel-filterable notification inbox with unread dots, `Mark all read`, severity-colored left accent borders, and theme-aligned Email / Slack / Webhook previews.
  - `user/events/` — Filterable World Events timeline across all 3 categories with severity strips and source links.
  - `admin/` — Operations Dashboard (KPI cards, 3 Live Keyless World Feeds + `Poll All Feeds` + Scheduled Auto-Poll, Event Simulator, Channel Kill Switches, `All Subscribers' Rules` oversight, and Delivery Audit Log with search, Retry, `Retry All Failed`, and CSV Export).
