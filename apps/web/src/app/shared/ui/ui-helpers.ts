import type { EventCategory, EventSeverity, RuleCategory } from '@world-alert/shared';

export interface FilterOption<T extends string = string> {
  value: T;
  label: string;
  shortLabel?: string;
}

export const CATEGORY_FILTER_OPTIONS: readonly FilterOption<RuleCategory>[] = [
  { value: 'all', label: 'All Categories', shortLabel: 'All' },
  { value: 'natural_disaster', label: 'Natural Disasters', shortLabel: 'Disasters' },
  { value: 'market_movement', label: 'Market Movements', shortLabel: 'Markets' },
  { value: 'breaking_news', label: 'Breaking News', shortLabel: 'News' },
];

export function getChannelIcon(type: string): string {
  switch (type) {
    case 'email':
      return 'lucideMail';
    case 'slack':
      return 'lucideHash';
    default:
      return 'lucideWebhook';
  }
}

export function extractSingleSelectValue<T extends string = string>(
  value: string | string[],
  fallback = '',
): T {
  return (Array.isArray(value) ? (value[0] ?? fallback) : value) as T;
}

export function severityAccentBarClass(severity: EventSeverity): string {
  switch (severity) {
    case 'critical':
      return 'bg-rose-500';
    case 'high':
      return 'bg-amber-500';
    case 'medium':
      return 'bg-sky-500';
    default:
      return 'bg-slate-400/70';
  }
}

export function formatCategoryLabel(category: EventCategory | 'all'): string {
  switch (category) {
    case 'natural_disaster':
      return 'Natural Disasters';
    case 'market_movement':
      return 'Market Movements';
    case 'breaking_news':
      return 'Breaking News';
    default:
      return 'All Categories';
  }
}

/**
 * Returns a trimmed external URL only when its protocol is http: or https:,
 * rejecting javascript:, data:, and malformed links.
 */
export function safeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}
