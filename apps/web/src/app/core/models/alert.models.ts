export type EventCategory = 'natural_disaster' | 'market_movement' | 'breaking_news';
export type RuleCategory = EventCategory | 'all';
export type EventSeverity = 'low' | 'medium' | 'high' | 'critical';
export type DeliveryStatus = 'sent' | 'failed' | 'suppressed';
export type MetricField = 'magnitude' | 'percentChange';

export interface EventMetrics {
  magnitude?: number;
  depthKm?: number;
  tsunami?: boolean;
  percentChange?: number;
  ticker?: string;
  price?: number;
  latitude?: number;
  longitude?: number;
}

export interface WorldEvent {
  id: string;
  source: string;
  externalId: string;
  category: EventCategory;
  severity: EventSeverity;
  title: string;
  summary: string;
  region: string;
  url: string | null;
  metrics: EventMetrics;
  tags: string[];
  occurredAt: string;
  ingestedAt: string;
}

export interface ChannelConfigField {
  key: string;
  label: string;
  type: 'text' | 'email' | 'url' | 'select' | 'boolean';
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: Array<{ label: string; value: string }>;
  defaultValue?: string | boolean;
}

export interface ChannelTypeWithStatus {
  type: string;
  displayName: string;
  description: string;
  icon: string;
  supportsLiveMode: boolean;
  configSchema: ChannelConfigField[];
  globallyEnabled: boolean;
  updatedAt: string;
}

export interface UserChannel {
  id: string;
  userId: string;
  channelType: string;
  label: string;
  config: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlertRule {
  id: string;
  userId: string;
  name: string;
  category: RuleCategory;
  minSeverity: EventSeverity;
  keywords: string[];
  metricField: MetricField | null;
  metricMinValue: number | null;
  cooldownMinutes: number;
  channelIds: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RulePreviewResponse {
  evaluatedCount: number;
  matchedCount: number;
  matches: Array<{
    event: WorldEvent;
    matched: boolean;
    reasons: string[];
  }>;
}

export interface RenderedNotification {
  format: 'email' | 'slack_blocks' | 'webhook_json';
  subject?: string;
  previewText: string;
  payload: Record<string, unknown>;
}

export interface SendResult {
  success: boolean;
  mode: 'sandbox' | 'live';
  rendered: RenderedNotification;
  error?: string;
}

export interface DeliveryRecord {
  id: string;
  ruleId: string;
  ruleName?: string;
  eventId: string;
  eventTitle?: string;
  eventCategory?: EventCategory;
  eventSeverity?: EventSeverity;
  userChannelId: string;
  channelLabel?: string;
  channelType: string;
  status: DeliveryStatus;
  attemptCount: number;
  lastError: string | null;
  suppressionReason: string | null;
  renderedPayload: RenderedNotification | null;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
}

export interface SourceRunRecord {
  id: string;
  sourceName: string;
  status: 'success' | 'failed';
  fetchedCount: number;
  insertedCount: number;
  matchedDeliveries: number;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string;
}

export interface AdminOverview {
  kpis: {
    totalEvents: number;
    totalRules: number;
    activeRules: number;
    activeChannels: number;
    deliveriesSent: number;
    deliveriesFailed: number;
    deliveriesSuppressed: number;
    successRate: number;
  };
  channelSettings: ChannelTypeWithStatus[];
  recentSourceRuns: SourceRunRecord[];
}

export interface SimulatorPreset {
  id: string;
  label: string;
  category: EventCategory;
  severity: EventSeverity;
  title: string;
  summary: string;
  region: string;
  url: string;
  metrics: EventMetrics;
  tags: string[];
}
