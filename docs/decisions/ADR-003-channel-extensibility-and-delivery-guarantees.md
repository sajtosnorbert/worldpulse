# ADR-003: Pluggable Channel Architecture & Delivery Guarantees

- **Status:** Accepted
- **Date:** 2026-12-08
- **Phase:** Milestone 1

## Context
The brief requires: *"Should work for both email and Slack. Make it flexible enough that we can add more channels later."*
In addition, real alerting systems must not spam users with duplicate notifications or silently drop failed deliveries.

## Decision
1. **Backend Plugin Pattern:** Define `NotificationChannelAdapter` and register implementations in NestJS via a `CHANNEL_ADAPTERS` multi-provider token injected into `ChannelRegistry`.
   - Built-in adapters: **`email`**, **`slack`**, and **`webhook`** (included as a 3rd channel to concretely prove extensibility).
2. **Frontend Schema-Driven Extensibility:** Each adapter exposes a declarative `configSchema: ChannelConfigField[]` via `GET /api/channels/types`. The Angular UI renders channel setup forms dynamically from this schema instead of hardcoding channel-specific forms.
3. **Sandbox/Capture Default + Optional Live Mode:**
   - Each user channel configuration supports a `deliveryMode` (`sandbox` default vs `live`).
   - In `sandbox` mode, adapters render the exact Email (subject, recipients, HTML/text body) or Slack Block Kit payload and persist it in `deliveries.rendered_payload_json` for rich UI preview — plus support an optional `simulateFailure` toggle so reviewers can test failure & Admin Retry flows deterministically!
   - In `live` mode, Slack/Webhook adapters perform real outbound HTTP POST requests (guarded by URL/SSRF validation), and Email uses SMTP when configured.
4. **Delivery Guarantees:**
   - **Idempotency:** SQL `UNIQUE(rule_id, event_id, user_channel_id)` prevents duplicate delivery of the same event for the same rule/channel.
   - **Cooldown:** Before dispatching, check if the same `(rule_id, user_channel_id)` succeeded within `rule.cooldownMinutes`; if so, record a `suppressed` delivery with reason `cooldown_active` for full auditability.
   - **Failure & Retry:** Failed sends are stored as `failed` with `attempt_count` and `last_error`, and can be retried from the Admin Audit Log.

## Alternatives Considered
- **Hardcoded `if (channel === 'email') ... else if (channel === 'slack')`:** Violates the core extensibility requirement.
- **External Queue (BullMQ + Redis / RabbitMQ):** Ideal for high-throughput production, but requires extra infrastructure services for reviewers. The `deliveries` table already models the transactional outbox state machine, so moving dispatch to a queue worker later is straightforward.

## Consequences
- **Positive:** Adding SMS, Teams, or PagerDuty requires adding a single adapter class + DI registration, with zero UI form rewrites.
- **Trade-off:** Outbound retries in MVP are synchronous/manual-triggered via Admin Retry (plus automatic bounded retry on transient errors) rather than backed by a distributed cron fleet.
