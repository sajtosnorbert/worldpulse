# AI Prompt History

This document records **all prompts** sent to the AI assistant during the assignment, in chronological order, along with brief annotations on intent, key outputs, and human steering decisions.

> **Language note:** Prompts were written in Hungarian (my working language) while repository documentation and code are written in English for reviewer clarity. Every prompt below is preserved verbatim.

---

## Prompt #001 — Task Analysis & Initial Plan Draft
- **Timestamp:** 2026-12-08 10:07 (+01:00)
- **Phase:** Milestone 0 (Planning)
- **Attachment:** `task-04-feature-design-and-build.docx` (2-page brief)
- **Prompt (verbatim):**
  > az alábbi dokumentumo tkaptam a sonrisa cégtől házi felvételi feladatnak
  > elemezd ki és készuíts tervet a feladat elvégzéséhez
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
- **Prompt (verbatim):**
  > 1. typescript, node, nestjs, angular, tailwind css, zard ui
  > 2. max 8 óra
  > 3. erősebb frontend fókusz
- **Intent:** Re-scope the plan to 8 realistic hours using my strongest stack and prioritize frontend architecture/UX.
- **AI Output Summary:**
  - Verified Zard UI (`@ngzard/ui`) setup requirements (Angular 19+, Tailwind v4, copy-paste shadcn-style components) and local runtime versions (`Node v25.7.0`, `npm 10.9.2`, `git 2.56.1`).
  - Refined the plan into 6 timeboxed milestones (M0–M5) totaling 8 hours.
  - Proposed schema-driven channel configuration in Angular (paired with NestJS `ChannelRegistry`), a "Test against recent events" dry-run Rule Builder, Sandbox/Capture previews for Email & Slack Block Kit, and an Admin Operations Dashboard with Event Simulator and Channel Kill Switch.
  - Flagged Windows + Node 25 native SQLite compilation risk upfront.
- **Human Review & Steering:**
  - Reviewed the refined 8-hour scope and explicit non-goals; approved moving into Milestone 0 execution.

---

## Prompt #003 — Approving Milestone 0 Execution
- **Timestamp:** 2026-12-08 10:15 (+01:00)
- **Phase:** Milestone 0 (Setup & Plan Commit)
- **Prompt (verbatim):**
  > mehet
- **Intent:** Initialize the git repository and create the initial planning and process-tracking documents before writing any application code.
- **AI Output Summary:**
  - Initialized git repository on `main`, created `.gitignore` (excluding `task/`, build outputs, local DB files), `docs/00-plan-of-attack.md`, `docs/ai-process/prompt-log.md`, and `docs/ai-process/critique-and-validation.md`.
  - Discovered git `user.name` and `user.email` were not configured on this machine before attempting the first commit.

---

## Prompt #004 — Git Author Setup & Proceeding to Milestone 1
- **Timestamp:** 2026-12-08 10:20 (+01:00)
- **Phase:** Milestone 0 → Milestone 1 (Framing, Architecture & ADRs)
- **Prompt (verbatim):**
  > 1. Sajtos Norbert, sajtos.norbert@gmail.com
  > 2. megfelelő
- **Intent:** Provide git author details for Milestone 0 commit and approve moving directly into Milestone 1 design artifacts.
- **AI Output Summary:**
  - Configured local git author and committed Milestone 0 (`d9d8357`).
  - Ran empirical preflight checks (`docs/ai-process/scratch/preflight-check.cjs`) confirming `node:sqlite` (`DatabaseSync`) on Node v25.7.0 and capturing a live USGS Earthquake GeoJSON sample (`docs/ai-process/scratch/usgs-sample.json`).
  - Produced `docs/01-problem-framing.md`, `docs/02-architecture.md`, and `docs/decisions/ADR-001` through `ADR-004`.
- **Verification Note:** Inspecting the real USGS payload caught that `properties.alert` is `null` on most M4.5–M5.5 events and `geometry.coordinates` uses `[lng, lat, depth]` order (logged as CV-004).

