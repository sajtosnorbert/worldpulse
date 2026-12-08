import { WorldEvent } from '@world-alert/shared';
import { RuleMatcherService } from '../src/rules/rule-matcher.service';

describe('RuleMatcherService', () => {
  const matcher = new RuleMatcherService();

  const quakeEvent: WorldEvent = {
    id: 'ev-1',
    source: 'usgs_earthquake',
    externalId: 'us-1',
    category: 'natural_disaster',
    severity: 'high',
    title: 'M 6.1 - Off the coast of Japan',
    summary: 'Strong shallow tremor detected near Sendai.',
    region: 'Japan',
    url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us-1',
    metrics: { magnitude: 6.1, depthKm: 20, tsunami: false },
    tags: ['earthquake', 'pacific'],
    occurredAt: new Date().toISOString(),
    ingestedAt: new Date().toISOString(),
  };

  const marketDropEvent: WorldEvent = {
    id: 'ev-2',
    source: 'simulator',
    externalId: 'sim-mkt-1',
    category: 'market_movement',
    severity: 'high',
    title: 'NVDA plunges -6.4% on export news',
    summary: 'Semiconductor stocks fell sharply in pre-market trading.',
    region: 'United States',
    url: null,
    metrics: { ticker: 'NVDA', percentChange: -6.4, price: 120.5 },
    tags: ['equities', 'NVDA'],
    occurredAt: new Date().toISOString(),
    ingestedAt: new Date().toISOString(),
  };

  it('matches when category, severity, and magnitude threshold are satisfied', () => {
    const result = matcher.evaluate(
      {
        category: 'natural_disaster',
        minSeverity: 'medium',
        keywords: [],
        regionFilter: null,
        metricField: 'magnitude',
        metricMinValue: 5.5,
        isActive: true,
      },
      quakeEvent,
    );

    expect(result.matched).toBe(true);
    expect(result.reasons.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects paused rules unless ignoreActiveFlag is enabled (dry-run)', () => {
    const pausedRule = {
      category: 'all' as const,
      minSeverity: 'low' as const,
      keywords: [],
      regionFilter: null,
      metricField: null,
      metricMinValue: null,
      isActive: false,
    };

    expect(matcher.evaluate(pausedRule, quakeEvent).matched).toBe(false);
    expect(matcher.evaluate(pausedRule, quakeEvent, { ignoreActiveFlag: true }).matched).toBe(true);
  });

  it('uses absolute value for percentChange so sharp drops (-6.4%) match >= 4% threshold', () => {
    const result = matcher.evaluate(
      {
        category: 'market_movement',
        minSeverity: 'medium',
        keywords: ['nvda', 'fed'],
        regionFilter: null,
        metricField: 'percentChange',
        metricMinValue: 4.0,
        isActive: true,
      },
      marketDropEvent,
    );

    expect(result.matched).toBe(true);
    expect(result.reasons.some((r) => r.includes('nvda'))).toBe(true);
  });

  it('rejects event when severity is below rule minimum', () => {
    const result = matcher.evaluate(
      {
        category: 'natural_disaster',
        minSeverity: 'critical',
        keywords: [],
        regionFilter: null,
        metricField: null,
        metricMinValue: null,
        isActive: true,
      },
      quakeEvent,
    );

    expect(result.matched).toBe(false);
  });

  it('rejects event when metric filter is configured but event lacks that metric', () => {
    const result = matcher.evaluate(
      {
        category: 'all',
        minSeverity: 'low',
        keywords: [],
        regionFilter: null,
        metricField: 'magnitude',
        metricMinValue: 4.0,
        isActive: true,
      },
      marketDropEvent,
    );

    expect(result.matched).toBe(false);
  });

  it('matches and filters events by optional regionFilter (case-insensitive)', () => {
    const base = {
      category: 'natural_disaster' as const,
      minSeverity: 'medium' as const,
      keywords: [],
      metricField: null,
      metricMinValue: null,
      isActive: true,
    };

    const japanMatch = matcher.evaluate({ ...base, regionFilter: 'japan' }, quakeEvent);
    expect(japanMatch.matched).toBe(true);
    expect(japanMatch.reasons.some((r) => r.includes('Region matches'))).toBe(true);

    const europeMiss = matcher.evaluate({ ...base, regionFilter: 'Europe' }, quakeEvent);
    expect(europeMiss.matched).toBe(false);
  });
});
