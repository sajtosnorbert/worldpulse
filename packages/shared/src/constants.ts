import type { DeliveryStatus, EventCategory, EventSeverity, RuleCategory } from './domain.types';

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  'natural_disaster',
  'market_movement',
  'breaking_news',
] as const;

export const RULE_CATEGORIES: readonly RuleCategory[] = ['all', ...EVENT_CATEGORIES] as const;

export const EVENT_SEVERITIES: readonly EventSeverity[] = [
  'low',
  'medium',
  'high',
  'critical',
] as const;

export const DELIVERY_STATUSES: readonly DeliveryStatus[] = [
  'sent',
  'failed',
  'suppressed',
] as const;

export const SEVERITY_RANK: Record<EventSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function isEventCategory(value: unknown): value is EventCategory {
  return typeof value === 'string' && (EVENT_CATEGORIES as readonly string[]).includes(value);
}

export function isRuleCategory(value: unknown): value is RuleCategory {
  return typeof value === 'string' && (RULE_CATEGORIES as readonly string[]).includes(value);
}

export function isEventSeverity(value: unknown): value is EventSeverity {
  return typeof value === 'string' && (EVENT_SEVERITIES as readonly string[]).includes(value);
}
