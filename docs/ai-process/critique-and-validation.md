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

---

*(New entries will be appended during Milestones 2–5 as backend code, frontend code, and tests are implemented and audited.)*
