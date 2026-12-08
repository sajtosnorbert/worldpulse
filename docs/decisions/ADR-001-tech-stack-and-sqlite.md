# ADR-001: Tech Stack & Zero-Setup SQLite Persistence

- **Status:** Accepted
- **Date:** 2026-12-08
- **Phase:** Milestone 1

## Context
The brief allows any technology stack. We have a self-imposed **8-hour budget** with a stronger frontend focus, and reviewers must be able to clone, install, and run the project with minimal friction on their own machine (no mandatory Docker containers or external database credentials).

During Milestone 0 environment verification, we observed the local environment is **Windows 11 + Node.js v25.7.0**.

## Decision
1. **Backend:** NestJS (TypeScript) for clean modular DI (especially multi-provider registration for pluggable channel adapters) and built-in Swagger/OpenAPI support.
2. **Frontend:** Angular (standalone components + Signals) + Tailwind CSS v4 + Zard UI (`@ngzard/ui`).
3. **Persistence:** File-backed **SQLite** using Node's built-in `node:sqlite` (`DatabaseSync`), encapsulated behind repository classes so swapping to PostgreSQL/TypeORM/Prisma later requires zero domain changes.

## Alternatives Considered
- **PostgreSQL + Docker Compose + Prisma:** Stronger for production horizontal scaling, but adds Docker startup friction and schema/migration boilerplate within an 8-hour budget.
- **`better-sqlite3` + TypeORM:** Popular in NestJS tutorials, but native C++ addons frequently fail `node-gyp` compilation on Windows with odd-numbered Node releases (v25) when prebuilt binaries are unavailable.
- **Pure in-memory arrays:** Fast to write, but loses all state on server restart and cannot properly demonstrate SQL unique constraints for event deduplication and delivery idempotency.

## Verification
Before accepting `node:sqlite`, we ran `docs/ai-process/scratch/preflight-check.cjs` on Node v25.7.0 and confirmed `DatabaseSync` executes DDL, parameterized inserts, and queries with zero external dependencies.

## Consequences
- **Positive:** Reviewers run `npm install` + start commands with zero database installation; real SQL `UNIQUE` constraints enforce deduplication and idempotency.
- **Trade-off:** Requires Node.js 22.5+ (with `node:sqlite`). Documented clearly in `README.md`.
- **Scaling Path:** Replace the SQLite repository implementations with PostgreSQL + Drizzle/Prisma while keeping service and adapter interfaces unchanged.
