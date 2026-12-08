export type EventCategory = 'natural_disaster' | 'market_movement' | 'breaking_news';
export type RuleCategory = EventCategory | 'all';
export type EventSeverity = 'low' | 'medium' | 'high' | 'critical';
export type DeliveryStatus = 'sent' | 'failed' | 'suppressed';
export type MetricField = 'magnitude' | 'percentChange';
export type UserRole = 'user' | 'admin';
export type ThemePreference = 'dark' | 'light';
export type LiveSourceKey = 'usgs_earthquake' | 'bbc_world_news' | 'coingecko_markets';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  title: string;
  role: UserRole;
  initials: string;
  theme?: ThemePreference;
}

export interface DemoAccountHint extends AuthUser {
  password: string;
}

export interface ChannelHealthSummary {
  lastSentAt: string | null;
  sentCount: number;
  failedCount: number;
  activeRuleCount: number;
}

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

export interface ChannelTypeDescriptor {
  type: string;
  displayName: string;
  description: string;
  icon: string;
  supportsLiveMode: boolean;
  configSchema: ChannelConfigField[];
}

export interface ChannelTypeWithStatus extends ChannelTypeDescriptor {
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
  health?: ChannelHealthSummary;
  createdAt: string;
  updatedAt: string;
}

export interface AlertRule {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  name: string;
  category: RuleCategory;
  minSeverity: EventSeverity;
  keywords: string[];
  regionFilter: string | null;
  metricField: MetricField | null;
  metricMinValue: number | null;
  cooldownMinutes: number;
  channelIds: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RenderedNotification {
  format: 'email' | 'slack_blocks' | 'webhook_json';
  subject?: string;
  previewText: string;
  payload: Record<string, unknown>;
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
  readAt?: string | null;
}

export interface LiveSourceDescriptor {
  key: LiveSourceKey;
  label: string;
  category: EventCategory;
  description: string;
}

export interface AutoPollStatus {
  enabled: boolean;
  intervalSeconds: number;
  lastRunAt: string | null;
  sources: LiveSourceDescriptor[];
}

export interface RealtimeUpdateEvent {
  type: 'event_ingested' | 'delivery_updated' | 'channel_toggled' | 'rule_updated' | 'source_polled' | 'heartbeat';
  timestamp: string;
  summary?: string;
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

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export interface SendResult {
  success: boolean;
  mode: 'sandbox' | 'live';
  rendered: RenderedNotification;
  error?: string;
}

export interface RuleMatchExplanation {
  matched: boolean;
  reasons: string[];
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
