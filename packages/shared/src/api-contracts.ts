import type {
  ChannelTypeWithStatus,
  DeliveryRecord,
  EventCategory,
  EventMetrics,
  EventSeverity,
  MetricField,
  RuleCategory,
  SourceRunRecord,
  WorldEvent,
} from './domain.types';

export interface CreateUserChannelDto {
  channelType: string;
  label: string;
  config: Record<string, unknown>;
  isActive?: boolean;
}

export interface UpdateUserChannelDto {
  label?: string;
  config?: Record<string, unknown>;
  isActive?: boolean;
}

export interface CreateAlertRuleDto {
  name: string;
  category: RuleCategory;
  minSeverity: EventSeverity;
  keywords?: string[];
  metricField?: MetricField | null;
  metricMinValue?: number | null;
  cooldownMinutes?: number;
  channelIds: string[];
  isActive?: boolean;
}

export type UpdateAlertRuleDto = Partial<CreateAlertRuleDto>;

export interface RulePreviewRequestDto {
  category: RuleCategory;
  minSeverity: EventSeverity;
  keywords?: string[];
  metricField?: MetricField | null;
  metricMinValue?: number | null;
}

export interface RulePreviewMatch {
  event: WorldEvent;
  matched: boolean;
  reasons: string[];
}

export interface RulePreviewResponse {
  evaluatedCount: number;
  matchedCount: number;
  matches: RulePreviewMatch[];
}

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

export interface SimulateEventResponse {
  inserted: boolean;
  event: WorldEvent;
  deliveries: DeliveryRecord[];
}

export interface PollUsgsResponse {
  run: SourceRunRecord;
  insertedEvents: WorldEvent[];
  deliveriesTriggered: number;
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

export interface DeleteResponse {
  deleted: boolean;
}
