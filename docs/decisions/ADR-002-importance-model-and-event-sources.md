# ADR-002: Defining "Something Important" & Event Sources

- **Status:** Accepted
- **Date:** 2026-12-08
- **Phase:** Milestone 1

## Context
The PM brief gives three examples (*breaking news, market movements, natural disasters*) without defining what makes an event "important" or where the data comes from.

## Decision
1. **Normalized Event Model:** Every ingested event is normalized into a `WorldEvent` with:
   - `category`: `'natural_disaster' | 'market_movement' | 'breaking_news'`
   - `severity`: `'low' | 'medium' | 'high' | 'critical'`
   - `title`, `summary`, `region`, `url`, `tags[]`
   - `metrics`: structured numeric properties (e.g., `magnitude`, `depthKm`, `tsunami`, `percentChange`, `ticker`)
2. **Hybrid Source Strategy:**
   - **Live Keyless Source:** **USGS Earthquake GeoJSON API** (`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson`) provides genuine, real-time natural disaster data with zero API key requirements.
   - **Deterministic Event Simulator:** Admin UI & API endpoint allowing 1-click injection of realistic preset or custom events across all 3 categories (`breaking_news`, `market_movement`, `natural_disaster`).
3. **Empirically Grounded USGS Severity Mapping:**
   After inspecting live USGS payloads (`docs/ai-process/scratch/usgs-sample.json`), we discovered `properties.alert` (PAGER color) is `null` for most M4.5–M5.5 earthquakes. Therefore, severity is derived primarily from `mag`, `tsunami`, and optional PAGER `alert` override:
   - `critical`: `tsunami === 1` OR `mag >= 6.5` OR `alert === 'red'`
   - `high`: `mag >= 5.5` OR `alert === 'orange'`
   - `medium`: `mag >= 4.8` OR `alert === 'yellow'`
   - `low`: all other M4.5+ events

## Alternatives Considered
- **LLM-based importance scoring for every incoming article:** Introduces API key requirements, cost, latency, and non-deterministic test behavior. Better suited as a v2 enrichment stage.
- **Scraping news sites or using free-tier key-gated APIs (NewsAPI, Alpha Vantage):** Breaks reviewer testing due to personal API keys and aggressive rate limits.

## Consequences
- **Positive:** Reviewers see real live global earthquake data AND can deterministically trigger market crashes, breaking news, or severe quakes on demand.
- **Trade-off:** Live polling in MVP covers natural disasters (USGS); adding RSS or WebSocket market feeds later only requires implementing a new `EventSourceAdapter` feeding into the same normalizer.
