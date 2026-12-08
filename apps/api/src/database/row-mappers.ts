import type {
  EventCategory,
  EventMetrics,
  EventSeverity,
  SourceRunRecord,
  WorldEvent,
} from '@world-alert/shared';

export interface WorldEventRow {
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

export interface SourceRunRow {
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

export function mapWorldEventRow(row: WorldEventRow): WorldEvent {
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
    metrics: JSON.parse(row.metrics_json) as EventMetrics,
    tags: JSON.parse(row.tags_json) as string[],
    occurredAt: row.occurred_at,
    ingestedAt: row.ingested_at,
  };
}

export function mapSourceRunRow(row: SourceRunRow): SourceRunRecord {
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
