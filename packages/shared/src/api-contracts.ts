import type {
  AuthUser,
  AutoPollStatus,
  ChannelTypeWithStatus,
  DeliveryRecord,
  EventCategory,
  EventMetrics,
  EventSeverity,
  MetricField,
  RuleCategory,
  SourceRunRecord,
  ThemePreference,
  WorldEvent,
} from './domain.types';

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface UpdatePreferencesDto {
  theme: ThemePreference;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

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
  regionFilter?: string | null;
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
  regionFilter?: string | null;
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

export interface PollSourceResponse {
  run: SourceRunRecord;
  insertedEvents: WorldEvent[];
  deliveriesTriggered: number;
}

export type PollUsgsResponse = PollSourceResponse;

export interface PollAllSourcesResponse {
  results: PollSourceResponse[];
  totalInserted: number;
  totalDeliveries: number;
}

export interface UpdateAutoPollDto {
  enabled: boolean;
  intervalSeconds?: number;
}

export interface RetryAllResponse {
  attempted: number;
  succeeded: number;
  failed: number;
}

export interface MarkReadResponse {
  updated: number;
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
  autoPoll: AutoPollStatus;
}

export interface DeleteResponse {
  deleted: boolean;
}
