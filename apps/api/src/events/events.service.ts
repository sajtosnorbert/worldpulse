import { BadRequestException, Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  AutoPollStatus,
  DeliveryRecord,
  isEventCategory,
  isEventSeverity,
  LiveSourceDescriptor,
  LiveSourceKey,
  PollAllSourcesResponse,
  PollSourceResponse,
  SimulateEventDto,
  SimulateEventResponse,
  SourceRunRecord,
  WorldEvent,
} from '@world-alert/shared';
import { validateHttpUrl } from '../common/utils/url-safety.util';
import {
  mapSourceRunRow,
  mapWorldEventRow,
  SourceRunRow,
  WorldEventRow,
} from '../database/row-mappers';
import { SqliteService } from '../database/sqlite.service';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { BbcNewsSourceService } from './bbc-news-source.service';
import { MarketsSourceService } from './markets-source.service';
import { RealtimeService } from './realtime.service';
import { NormalizedIncomingEvent, UsgsSourceService } from './usgs-source.service';

export const LIVE_SOURCE_DESCRIPTORS: readonly LiveSourceDescriptor[] = [
  {
    key: 'usgs_earthquake',
    label: 'USGS Seismic Feed',
    category: 'natural_disaster',
    description: 'Live global M4.5+ earthquakes (GeoJSON, keyless).',
  },
  {
    key: 'bbc_world_news',
    label: 'BBC World News RSS',
    category: 'breaking_news',
    description: 'Live global breaking headlines with crisis keyword triage (RSS XML, keyless).',
  },
  {
    key: 'coingecko_markets',
    label: 'Global Markets Snapshot',
    category: 'market_movement',
    description: 'Live 24h crypto/asset volatility moves via CoinGecko with Binance fallback (keyless).',
  },
] as const;

@Injectable()
export class EventsService implements OnModuleDestroy {
  private autoPollEnabled = false;
  private autoPollIntervalSeconds = 120;
  private autoPollLastRunAt: string | null = null;
  private autoPollTimer: ReturnType<typeof setInterval> | null = null;
  private autoPollInFlight = false;

  constructor(
    private readonly sqlite: SqliteService,
    private readonly usgsSource: UsgsSourceService,
    private readonly bbcNewsSource: BbcNewsSourceService,
    private readonly marketsSource: MarketsSourceService,
    private readonly deliveriesService: DeliveriesService,
    private readonly realtime: RealtimeService,
  ) {}

  onModuleDestroy(): void {
    this.stopAutoPollTimer();
  }

  getAutoPollStatus(): AutoPollStatus {
    return {
      enabled: this.autoPollEnabled,
      intervalSeconds: this.autoPollIntervalSeconds,
      lastRunAt: this.autoPollLastRunAt,
      sources: [...LIVE_SOURCE_DESCRIPTORS],
    };
  }

  updateAutoPoll(enabled: boolean, intervalSeconds?: number): AutoPollStatus {
    if (intervalSeconds !== undefined && !Number.isNaN(Number(intervalSeconds))) {
      this.autoPollIntervalSeconds = Math.max(30, Math.min(900, Math.round(intervalSeconds)));
    }
    this.autoPollEnabled = enabled;
    this.stopAutoPollTimer();

    if (this.autoPollEnabled) {
      this.autoPollTimer = setInterval(() => {
        if (this.autoPollInFlight) return;
        this.autoPollInFlight = true;
        void this.pollAllSources()
          .catch(() => {
            // Individual source failures are recorded in source_runs
          })
          .finally(() => {
            this.autoPollInFlight = false;
          });
      }, this.autoPollIntervalSeconds * 1000);
      this.autoPollTimer.unref?.();
    }

    this.realtime.emit(
      'source_polled',
      `Auto-polling ${this.autoPollEnabled ? `enabled (${this.autoPollIntervalSeconds}s)` : 'paused'}`,
    );
    return this.getAutoPollStatus();
  }

  private stopAutoPollTimer(): void {
    if (this.autoPollTimer) {
      clearInterval(this.autoPollTimer);
      this.autoPollTimer = null;
    }
  }

  listEvents(filters?: { category?: string; severity?: string; limit?: number }): WorldEvent[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filters?.category && filters.category !== 'all') {
      clauses.push('category = ?');
      params.push(filters.category);
    }
    if (filters?.severity && filters.severity !== 'all') {
      clauses.push('severity = ?');
      params.push(filters.severity);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(100, filters?.limit ?? 50));
    params.push(limit);

    const rows = this.sqlite.connection
      .prepare(`SELECT * FROM world_events ${where} ORDER BY occurred_at DESC LIMIT ?`)
      .all(...params) as unknown as WorldEventRow[];

    return rows.map(mapWorldEventRow);
  }

  async ingestEvent(
    incoming: NormalizedIncomingEvent,
    options?: { silentRealtime?: boolean },
  ): Promise<{ inserted: boolean; event: WorldEvent; deliveries: DeliveryRecord[] }> {
    const existing = this.sqlite.connection
      .prepare('SELECT * FROM world_events WHERE source = ? AND external_id = ?')
      .get(incoming.source, incoming.externalId) as unknown as WorldEventRow | undefined;

    if (existing) {
      return { inserted: false, event: mapWorldEventRow(existing), deliveries: [] };
    }

    const id = randomUUID();
    const ingestedAt = new Date().toISOString();

    this.sqlite.connection
      .prepare(
        `INSERT INTO world_events (
          id, source, external_id, category, severity, title, summary,
          region, url, metrics_json, tags_json, occurred_at, ingested_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        incoming.source,
        incoming.externalId,
        incoming.category,
        incoming.severity,
        incoming.title,
        incoming.summary,
        incoming.region,
        incoming.url,
        JSON.stringify(incoming.metrics ?? {}),
        JSON.stringify(incoming.tags ?? []),
        incoming.occurredAt,
        ingestedAt,
      );

    const created: WorldEvent = {
      id,
      source: incoming.source,
      externalId: incoming.externalId,
      category: incoming.category,
      severity: incoming.severity,
      title: incoming.title,
      summary: incoming.summary,
      region: incoming.region,
      url: incoming.url,
      metrics: incoming.metrics ?? {},
      tags: incoming.tags ?? [],
      occurredAt: incoming.occurredAt,
      ingestedAt,
    };

    const deliveries = await this.deliveriesService.processEventForAllRules(created);
    if (!options?.silentRealtime) {
      this.realtime.emit('event_ingested', created.title);
    }
    return { inserted: true, event: created, deliveries };
  }

  async simulateEvent(dto: SimulateEventDto): Promise<SimulateEventResponse> {
    const title = typeof dto?.title === 'string' ? dto.title.trim() : '';
    const summary = typeof dto?.summary === 'string' ? dto.summary.trim() : '';
    if (!title || !summary) {
      throw new BadRequestException('Simulated event requires "title" and "summary".');
    }
    if (!isEventCategory(dto.category)) {
      throw new BadRequestException(`Invalid category "${String(dto.category)}".`);
    }
    if (!isEventSeverity(dto.severity)) {
      throw new BadRequestException(`Invalid severity "${String(dto.severity)}".`);
    }
    const rawUrl = typeof dto.url === 'string' ? dto.url.trim() : '';
    if (rawUrl) {
      const check = validateHttpUrl(rawUrl);
      if (!check.valid) {
        throw new BadRequestException(check.error);
      }
    }

    const now = new Date().toISOString();
    const externalId = dto.externalId?.trim() || `sim-${Date.now()}-${randomUUID().slice(0, 6)}`;
    return this.ingestEvent({
      source: 'simulator',
      externalId,
      category: dto.category,
      severity: dto.severity,
      title,
      summary,
      region: dto.region?.trim() || 'Global',
      url: rawUrl || null,
      metrics: dto.metrics ?? {},
      tags: dto.tags ?? [],
      occurredAt: now,
    });
  }

  async pollUsgsFeed(): Promise<PollSourceResponse> {
    return this.pollSource('usgs_earthquake');
  }

  async pollSource(sourceKey: LiveSourceKey): Promise<PollSourceResponse> {
    const runId = randomUUID();
    const startedAt = new Date().toISOString();

    try {
      const incomingEvents = await this.fetchBySource(sourceKey);
      const insertedEvents: WorldEvent[] = [];
      let deliveriesTriggered = 0;

      for (const incoming of incomingEvents) {
        const res = await this.ingestEvent(incoming, { silentRealtime: true });
        if (res.inserted) {
          insertedEvents.push(res.event);
          deliveriesTriggered += res.deliveries.length;
        }
      }

      const finishedAt = new Date().toISOString();
      this.autoPollLastRunAt = finishedAt;

      this.recordSourceRun({
        id: runId,
        sourceName: sourceKey,
        status: 'success',
        fetchedCount: incomingEvents.length,
        insertedCount: insertedEvents.length,
        matchedDeliveries: deliveriesTriggered,
        errorMessage: null,
        startedAt,
        finishedAt,
      });

      this.realtime.emit(
        'source_polled',
        `${sourceKey}: +${insertedEvents.length} new, ${deliveriesTriggered} alerts`,
      );

      return {
        run: this.getSourceRun(runId),
        insertedEvents,
        deliveriesTriggered,
      };
    } catch (err) {
      const finishedAt = new Date().toISOString();
      const message = err instanceof Error ? err.message : `Unknown ${sourceKey} polling error`;
      this.recordSourceRun({
        id: runId,
        sourceName: sourceKey,
        status: 'failed',
        fetchedCount: 0,
        insertedCount: 0,
        matchedDeliveries: 0,
        errorMessage: message,
        startedAt,
        finishedAt,
      });
      throw err;
    }
  }

  async pollAllSources(): Promise<PollAllSourcesResponse> {
    const keys: LiveSourceKey[] = ['usgs_earthquake', 'bbc_world_news', 'coingecko_markets'];
    const settled = await Promise.allSettled(keys.map((k) => this.pollSource(k)));
    const results: PollSourceResponse[] = [];
    let totalInserted = 0;
    let totalDeliveries = 0;

    for (const item of settled) {
      if (item.status === 'fulfilled') {
        results.push(item.value);
        totalInserted += item.value.insertedEvents.length;
        totalDeliveries += item.value.deliveriesTriggered;
      }
    }

    return { results, totalInserted, totalDeliveries };
  }

  private fetchBySource(sourceKey: LiveSourceKey): Promise<NormalizedIncomingEvent[]> {
    switch (sourceKey) {
      case 'usgs_earthquake':
        return this.usgsSource.fetchLatestEvents();
      case 'bbc_world_news':
        return this.bbcNewsSource.fetchLatestEvents();
      case 'coingecko_markets':
        return this.marketsSource.fetchLatestEvents();
    }
  }

  listSourceRuns(limit = 15): SourceRunRecord[] {
    const rows = this.sqlite.connection
      .prepare('SELECT * FROM source_runs ORDER BY started_at DESC LIMIT ?')
      .all(limit) as unknown as SourceRunRow[];

    return rows.map(mapSourceRunRow);
  }

  private getSourceRun(id: string): SourceRunRecord {
    const row = this.sqlite.connection
      .prepare('SELECT * FROM source_runs WHERE id = ?')
      .get(id) as unknown as SourceRunRow;

    return mapSourceRunRow(row);
  }

  private recordSourceRun(run: SourceRunRecord): void {
    this.sqlite.connection
      .prepare(
        `INSERT INTO source_runs (
          id, source_name, status, fetched_count, inserted_count,
          matched_deliveries, error_message, started_at, finished_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        run.id,
        run.sourceName,
        run.status,
        run.fetchedCount,
        run.insertedCount,
        run.matchedDeliveries,
        run.errorMessage,
        run.startedAt,
        run.finishedAt,
      );
  }
}
