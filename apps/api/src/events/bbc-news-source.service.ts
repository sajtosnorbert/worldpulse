import { Injectable } from '@nestjs/common';
import type { EventSeverity } from '@world-alert/shared';
import type { NormalizedIncomingEvent } from './usgs-source.service';

export const BBC_WORLD_RSS_URL = 'https://feeds.bbci.co.uk/news/world/rss.xml';

const CRITICAL_KEYWORDS = [
  'emergency',
  'war',
  'missile',
  'airstrike',
  'tsunami',
  'blackout',
  'nuclear',
  'evacuation',
  'earthquake',
  'state of emergency',
];

const HIGH_KEYWORDS = [
  'outage',
  'sanctions',
  'attack',
  'strike',
  'crisis',
  'conflict',
  'ceasefire',
  'cyber',
  'tariff',
  'supply chain',
  'central bank',
  'explosion',
  'flood',
  'wildfire',
];

const REGION_MATCHERS: Array<[string, RegExp]> = [
  ['Middle East', /\b(israel|gaza|iran|syria|lebanon|yemen|iraq|saudi|qatar|uae|red sea|middle east)\b/i],
  ['Europe', /\b(ukraine|russia|uk|britain|france|germany|eu|europe|nato|poland|spain|italy|london|paris|berlin)\b/i],
  ['Asia-Pacific', /\b(china|japan|taiwan|korea|india|australia|pacific|asia|tokyo|beijing|hong kong|philippines)\b/i],
  ['Americas', /\b(us|u\.s\.|usa|america|canada|mexico|brazil|trump|white house|washington|pentagon|fed)\b/i],
  ['Africa', /\b(sudan|nigeria|kenya|egypt|south africa|congo|ethiopia|africa)\b/i],
];

@Injectable()
export class BbcNewsSourceService {
  async fetchLatestEvents(feedUrl = BBC_WORLD_RSS_URL, limit = 10): Promise<NormalizedIncomingEvent[]> {
    const response = await fetch(feedUrl, {
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml',
        'User-Agent': 'WorldPulse/1.0',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`BBC World RSS returned HTTP ${response.status}`);
    }

    const xml = await response.text();
    return this.parseRssXml(xml, limit);
  }

  parseRssXml(xml: string, limit = 10): NormalizedIncomingEvent[] {
    const items = Array.from(xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi));
    const events: NormalizedIncomingEvent[] = [];

    for (const match of items.slice(0, limit)) {
      const block = match[1];
      const title = this.extractTag(block, 'title');
      const description = this.extractTag(block, 'description');
      const link = this.extractTag(block, 'link');
      const guid = this.extractTag(block, 'guid') || link || title;
      const pubDate = this.extractTag(block, 'pubDate');

      if (!title || !guid) continue;

      const combined = `${title} ${description}`;
      const severity = this.classifySeverity(combined);
      const region = this.inferRegion(combined);
      const parsedDate = pubDate ? new Date(pubDate) : new Date();
      const occurredAt = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();

      const tags = ['breaking', 'news', 'bbc', region.toLowerCase()];
      for (const kw of [...CRITICAL_KEYWORDS, ...HIGH_KEYWORDS]) {
        if (combined.toLowerCase().includes(kw)) {
          tags.push(kw);
        }
      }

      events.push({
        source: 'bbc_world_news',
        externalId: guid.slice(0, 180),
        category: 'breaking_news',
        severity,
        title,
        summary: description || title,
        region,
        url: link || null,
        metrics: {},
        tags: Array.from(new Set(tags)).slice(0, 8),
        occurredAt,
      });
    }

    return events;
  }

  private extractTag(block: string, tag: string): string {
    const match = block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
    if (!match) return '';
    const raw = match[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1').trim();
    return raw
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/<[^>]+>/g, '')
      .trim();
  }

  private classifySeverity(text: string): EventSeverity {
    const lower = text.toLowerCase();
    if (CRITICAL_KEYWORDS.some((kw) => lower.includes(kw))) return 'critical';
    if (HIGH_KEYWORDS.some((kw) => lower.includes(kw))) return 'high';
    return 'medium';
  }

  private inferRegion(text: string): string {
    for (const [region, regex] of REGION_MATCHERS) {
      if (regex.test(text)) return region;
    }
    return 'Global';
  }
}
