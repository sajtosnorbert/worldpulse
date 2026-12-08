# ADR-005: Multi-User Demo Authentication, Live Keyless Feeds & SSE Streaming

- **Status:** Accepted (supersedes single-user assumption in ADR-004)
- **Date:** 2026-12-08

## Context
After completing the MVP, we evaluated usability against the original brief:
1. Only **Natural Disasters** had a live feed (USGS); Breaking News and Market Movements relied purely on the simulator, and polling was strictly manual.
2. Only one demo user existed, so reviewers could not observe true per-user rule/channel isolation or role-enforced `/api/admin/*` boundaries.
3. Users had to manually click `Sync` to observe newly ingested events or background updates.

## Decision
1. **Lightweight Demo Authentication with Pre-Filled Credentials & SQLite Sessions:**
   - Added `users` and `sessions` tables in SQLite with `scryptSync` + `timingSafeEqual` password verification.
   - Seeded 3 demo accounts (`alex@worldpulse.dev` / `demo1234`, `maya@worldpulse.dev` / `demo1234`, `admin@worldpulse.dev` / `admin1234`) with isolated channels, rules, and inbox deliveries.
   - Added `/login` with pre-filled credentials + 1-click Demo Account cards, HTTP Bearer `authInterceptor`, and Angular route guards (`authGuard`, `adminGuard`, `guestGuard`) that preserve `?redirect=...` across refreshes.
   - Kept `OptionalAuthGuard` / `x-demo-role: admin` fallback only when no Bearer token is provided so Swagger try-out and unit tests remain frictionless, while strictly enforcing `403 Forbidden` whenever an authenticated subscriber calls `/api/admin/*`.
2. **100% Keyless Live Feeds Across All 3 Brief Categories + Scheduled Auto-Poll:**
   - **Natural Disasters:** USGS Earthquake GeoJSON (`4.5_day.geojson`).
   - **Breaking News:** BBC World News RSS (`feeds.bbci.co.uk/news/world/rss.xml`) parsed with zero extra npm dependencies and keyword-based severity/region triage.
   - **Market Movements:** CoinGecko 24h markets API with automatic Binance 24hr ticker fallback if CoinGecko rate-limits.
   - Added Admin-toggleable **Scheduled Auto-Poll** (`60s` / `120s` / `300s`) and **Poll All Feeds** endpoint, with deterministic simulator fallback whenever offline.
3. **Server-Sent Events (`GET /api/events/stream`) for Real-Time UI Updates:**
   - Added `RealtimeService` pushing lightweight invalidation events (`event_ingested`, `delivery_updated`, `channel_toggled`, `rule_updated`, `source_polled`) + 25s heartbeats.
   - Angular's `AppStateService` subscribes via `EventSource` and debounces silent refreshes (`350ms`), keeping all open tabs live without WebSocket infrastructure overhead.

## Consequences
- **Positive:** Reviewers experience realistic multi-user isolation, true role-guarded Admin oversight across all subscribers' rules, zero-API-key live data across all 3 categories in the brief, and automatic UI updates — still with zero Docker, zero Redis, and zero API keys.
- **Trade-off:** Session tokens live in local SQLite (`sessions`) rather than signed JWTs with refresh rotation; in production, swap `AuthService` for an OIDC/JWT provider (Auth0/Cognito) while keeping the `AuthUser` contract and guards unchanged.
