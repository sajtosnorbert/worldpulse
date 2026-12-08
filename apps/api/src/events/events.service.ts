import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  DeliveryRecord,
  EventCategory,
  EventMetrics,
  EventSeverity,
  SourceRunRecord,
  WorldEvent,
} from '../common/types/domain.types';
import { SqliteService } from '../database/sqlite.service';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { NormalizedIncomingEvent, UsgsSourceService } from './usgs-source.service';

export interface SimulateEventDto {
  category: EventCategory;
  severity: EventSeverity;
  title: string;
  summary: string;
  region?: string;
  url?: string;
  metrics?: EventMetrics;
  tags?: string[];
  externalId?: string;
}

interface WorldEventRow {
  id: string;
  source: string;
  external_id: string;
  category: EventCategory;
  severity: EventSeverity;
  title: string;
  summary: string;
  region: string;
  url: string | null;
  metrics_json: string;
  tags_json: string;
  occurred_at: string;
  ingested_at: string;
}

interface SourceRunRow {
  id: string;
  source_name: string;
  status: 'success' | 'failed';
  fetched_count: number;
  inserted_count: number;
  matched_deliveries: number;
  error_message: string | null;
  started_at: string;
  finished_at: string;
}

@Injectable()
export class EventsService {
  constructor(
    private readonly sqlite: SqliteService,
    private readonly usgsSource: UsgsSourceService,
    private readonly deliveriesService: DeliveriesService,
  ) {}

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

    return rows.map((row) => this.mapRow(row));
  }

  async ingestEvent(
    incoming: NormalizedIncomingEvent,
  ): Promise<{ inserted: boolean; event: WorldEvent; deliveries: DeliveryRecord[] }> {
    const existing = this.sqlite.connection
      .prepare('SELECT * FROM world_events WHERE source = ? AND external_id = ?')
      .get(incoming.source, incoming.externalId) as unknown as WorldEventRow | undefined;

    if (existing) {
      return { inserted: false, event: this.mapRow(existing), deliveries: [] };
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
    return { inserted: true, event: created, deliveries };
  }

  async simulateEvent(dto: SimulateEventDto) {
    const now = new Date().toISOString();
    const externalId = dto.externalId?.trim() || `sim-${Date.now()}-${randomUUID().slice(0, 6)}`;
    return this.ingestEvent({
      source: 'simulator',
      externalId,
      category: dto.category,
      severity: dto.severity,
      title: dto.title.trim(),
      summary: dto.summary.trim(),
      region: dto.region?.trim() || 'Global',
      url: dto.url?.trim() || null,
      metrics: dto.metrics ?? {},
      tags: dto.tags ?? [],
      occurredAt: now,
    });
  }

  async pollUsgsFeed(): Promise<{
    run: SourceRunRecord;
    insertedEvents: WorldEvent[];
    deliveriesTriggered: number;
  }> {
    const runId = randomUUID();
    const startedAt = new Date().toISOString();

    try {
      const incomingEvents = await this.usgsSource.fetchLatestEvents();
      const insertedEvents: WorldEvent[] = [];
      let deliveriesTriggered = 0;

      for (const incoming of incomingEvents) {
        const res = await this.ingestEvent(incoming);
        if (res.inserted) {
          insertedEvents.push(res.event);
          deliveriesTriggered += res.deliveries.length;
        }
      }

      const finishedAt = new Date().toISOString();
      this.recordSourceRun({
        id: runId,
        sourceName: 'usgs_earthquake',
        status: 'success',
        fetchedCount: incomingEvents.length,
        insertedCount: insertedEvents.length,
        matchedDeliveries: deliveriesTriggered,
        errorMessage: null,
        startedAt,
        finishedAt,
      });

      return {
        run: this.getSourceRun(runId),
        insertedEvents,
        deliveriesTriggered,
      };
    } catch (err) {
      const finishedAt = new Date().toISOString();
      const message = err instanceof Error ? err.message : 'Unknown USGS polling error';
      this.recordSourceRun({
        id: runId,
        sourceName: 'usgs_earthquake',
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

  listSourceRuns(limit = 15): SourceRunRecord[] {
    const rows = this.sqlite.connection
      .prepare('SELECT * FROM source_runs ORDER BY started_at DESC LIMIT ?')
      .all(limit) as unknown as SourceRunRow[];

    return rows.map((row) => ({
      id: row.id,
      sourceName: row.source_name,
      status: row.status,
      fetchedCount: row.fetched_count,
      insertedCount: row.inserted_count,
      matchedDeliveries: row.matched_deliveries,
      errorMessage: row.error_message,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
    }));
  }

  private getSourceRun(id: string): SourceRunRecord {
    const row = this.sqlite.connection
      .prepare('SELECT * FROM source_runs WHERE id = ?')
      .get(id) as unknown as SourceRunRow;

    return {
      id: row.id,
      sourceName: row.source_name,
      status: row.status,
      fetchedCount: row.fetched_count,
      insertedCount: row.inserted_count,
      matchedDeliveries: row.matched_deliveries,
      errorMessage: row.error_message,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
    };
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

  private mapRow(row: WorldEventRow): WorldEvent {
    return {
      id: row.id,
      source: row.source,
      externalId: row.external_id,
      category: row.category,
      severity: row.severity,
      title: row.title,
      summary: row.summary,
      region: row.region,
      url: row.url,
      metrics: JSON.parse(row.metrics_json),
      tags: JSON.parse(row.tags_json),
      occurredAt: row.occurred_at,
      ingestedAt: row.ingested_at,
    };
  }
}
