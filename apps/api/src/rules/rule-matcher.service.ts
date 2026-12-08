import { Injectable } from '@nestjs/common';
import {
  AlertRule,
  RuleMatchExplanation,
  SEVERITY_RANK,
  WorldEvent,
} from '@world-alert/shared';

export type RuleMatcherInput = Pick<
  AlertRule,
  'category' | 'minSeverity' | 'keywords' | 'regionFilter' | 'metricField' | 'metricMinValue' | 'isActive'
>;

@Injectable()
export class RuleMatcherService {
  /**
   * Pure, deterministic rule evaluation returning both the match boolean
   * and human-readable reasons (used in Rule Builder dry-run previews).
   */
  evaluate(
    rule: RuleMatcherInput,
    event: WorldEvent,
    options?: { ignoreActiveFlag?: boolean },
  ): RuleMatchExplanation {
    const reasons: string[] = [];

    if (!options?.ignoreActiveFlag && !rule.isActive) {
      return { matched: false, reasons: ['Rule is paused'] };
    }

    // 1. Category check
    if (rule.category !== 'all' && rule.category !== event.category) {
      return {
        matched: false,
        reasons: [`Category mismatch (rule: ${rule.category}, event: ${event.category})`],
      };
    }
    reasons.push(
      rule.category === 'all' ? 'Matches any category' : `Category matches (${event.category})`,
    );

    // 2. Severity threshold check
    if (SEVERITY_RANK[event.severity] < SEVERITY_RANK[rule.minSeverity]) {
      return {
        matched: false,
        reasons: [`Severity ${event.severity} is below minimum ${rule.minSeverity}`],
      };
    }
    reasons.push(`Severity ${event.severity} ≥ ${rule.minSeverity}`);

    // 3. Optional keyword match (case-insensitive ANY match across title, summary, region, tags)
    const cleanedKeywords = (rule.keywords ?? [])
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length > 0);

    if (cleanedKeywords.length > 0) {
      const searchable = [
        event.title,
        event.summary,
        event.region,
        ...(event.tags ?? []),
        event.metrics.ticker ?? '',
      ]
        .join(' ')
        .toLowerCase();

      const matchedKeywords = cleanedKeywords.filter((kw) => searchable.includes(kw));
      if (matchedKeywords.length === 0) {
        return {
          matched: false,
          reasons: [`None of the keywords [${cleanedKeywords.join(', ')}] appeared in the event`],
        };
      }
      reasons.push(`Matched keyword(s): ${matchedKeywords.join(', ')}`);
    }

    // 3b. Optional region / geo filter (case-insensitive substring match against region, title, tags)
    const regionTerm = rule.regionFilter?.trim().toLowerCase() ?? '';
    if (regionTerm.length > 0) {
      const geoSearchable = [event.region, event.title, ...(event.tags ?? [])]
        .join(' ')
        .toLowerCase();
      if (!geoSearchable.includes(regionTerm)) {
        return {
          matched: false,
          reasons: [`Region "${event.region}" does not match filter "${rule.regionFilter?.trim()}"`],
        };
      }
      reasons.push(`Region matches "${rule.regionFilter?.trim()}"`);
    }

    // 4. Optional numeric metric threshold (uses absolute value for percentChange so -6.2% matches >= 4%)
    if (rule.metricField && rule.metricMinValue !== null && rule.metricMinValue !== undefined) {
      const rawMetric = event.metrics[rule.metricField];
      if (typeof rawMetric !== 'number' || Number.isNaN(rawMetric)) {
        return {
          matched: false,
          reasons: [`Event has no numeric "${rule.metricField}" metric`],
        };
      }

      const comparable =
        rule.metricField === 'percentChange' ? Math.abs(rawMetric) : rawMetric;

      if (comparable < rule.metricMinValue) {
        return {
          matched: false,
          reasons: [
            `Metric ${rule.metricField} (${rawMetric}) is below threshold ${rule.metricMinValue}`,
          ],
        };
      }

      reasons.push(
        rule.metricField === 'percentChange'
          ? `|percentChange| (${Math.abs(rawMetric)}%) ≥ ${rule.metricMinValue}%`
          : `${rule.metricField} (${rawMetric}) ≥ ${rule.metricMinValue}`,
      );
    }

    return { matched: true, reasons };
  }
}
