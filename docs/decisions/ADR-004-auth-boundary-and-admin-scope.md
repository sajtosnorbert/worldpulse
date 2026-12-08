# ADR-004: Auth Boundary & Admin Operations Scope

- **Status:** Accepted
- **Date:** 2026-12-08
- **Phase:** Milestone 1

## Context
The brief states *"We need an admin view too"* without specifying authentication, RBAC hierarchy, or exact admin capabilities. Implementing full OAuth2/JWT registration, password hashing, and session management inside an 8-hour budget would consume time better spent on core alerting, extensibility, and UX.

## Decision
1. **Explicit Route & Role Separation (Lightweight Demo Auth):**
   - Separate admin endpoints cleanly under `/api/admin/*` protected by a lightweight `RoleGuard` checking the `x-demo-role: admin` header (easily replaceable with a JWT/Passport guard in production).
   - Seed two demo identities (`user-1`: standard user "Alex Rivera", `admin-1`: ops admin) with an instant **User View / Admin View** switcher in the Angular top bar.
2. **Admin View Scope (High-Signal Operational Capabilities):**
   - **Operational KPIs:** Active rules, ingested events, total deliveries, delivery success rate, failed/suppressed counts.
   - **Event Sources & Simulator:** Live USGS poll trigger (with run history & error visibility) + Event Simulator for deterministic demos.
   - **Channel Control Center (Kill Switch):** Globally disable/enable any registered channel type (e.g., pause all Slack deliveries during an outage without mutating user rules).
   - **Delivery Audit Log & Recovery:** Filterable global delivery table with error details, rendered payload inspector, and 1-click **Retry** for failed deliveries.

## Alternatives Considered
- **Full JWT Auth + Login Screen:** Adds friction for reviewers (having to register/login before seeing the product) and eats 1–1.5 hours of boilerplate without demonstrating unique architectural judgment for this brief.
- **Read-only Admin Table:** Too passive; real ops admins need actionable controls (kill switch, manual poll, retry).

## Consequences
- **Positive:** Reviewers land immediately in a populated, working application and can toggle between User and Admin views in 1 click, while backend route boundaries remain cleanly enforced.
- **Security Note:** Clearly marked as demo-only header auth; production deployment must replace `DemoRoleGuard` with verified JWT claims / SSO.
