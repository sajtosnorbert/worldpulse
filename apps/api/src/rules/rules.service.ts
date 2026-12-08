import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  AlertRule,
  EventSeverity,
  MetricField,
  RuleCategory,
  WorldEvent,
} from '../common/types/domain.types';
import { DEFAULT_DEMO_USER_ID, SqliteService } from '../database/sqlite.service';
import { RuleMatcherService } from './rule-matcher.service';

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

export interface UpdateAlertRuleDto extends Partial<CreateAlertRuleDto> {}

export interface RulePreviewRequestDto {
  category: RuleCategory;
  minSeverity: EventSeverity;
  keywords?: string[];
  metricField?: MetricField | null;
  metricMinValue?: number | null;
}

interface AlertRuleRow {
  id: string;
  user_id: string;
  name: string;
  category: RuleCategory;
  min_severity: EventSeverity;
  keywords_json: string;
  metric_field: MetricField | null;
  metric_min_value: number | null;
  cooldown_minutes: number;
  channel_ids_json: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface WorldEventRow {
  id: string;
  source: string;
  external_id: string;
  category: WorldEvent['category'];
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

const VALID_CATEGORIES = new Set(['all', 'natural_disaster', 'market_movement', 'breaking_news']);
const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);

@Injectable()
export class RulesService {
  constructor(
    private readonly sqlite: SqliteService,
    private readonly matcher: RuleMatcherService,
  ) {}

  listRules(userId = DEFAULT_DEMO_USER_ID): AlertRule[] {
    const rows = this.sqlite.connection
      .prepare('SELECT * FROM alert_rules WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as unknown as AlertRuleRow[];

    return rows.map((r) => this.mapRow(r));
  }

  listAllRules(): AlertRule[] {
    const rows = this.sqlite.connection
      .prepare('SELECT * FROM alert_rules ORDER BY created_at DESC')
      .all() as unknown as AlertRuleRow[];

    return rows.map((r) => this.mapRow(r));
  }

  getRuleById(id: string): AlertRule {
    const row = this.sqlite.connection
      .prepare('SELECT * FROM alert_rules WHERE id = ?')
      .get(id) as unknown as AlertRuleRow | undefined;

    if (!row) {
      throw new NotFoundException(`Alert rule "${id}" not found.`);
    }
    return this.mapRow(row);
  }

  createRule(dto: CreateAlertRuleDto, userId = DEFAULT_DEMO_USER_ID): AlertRule {
    this.validateRulePayload(dto);

    const id = randomUUID();
    const now = new Date().toISOString();
    const keywords = this.normalizeKeywords(dto.keywords ?? []);
    const cooldownMinutes = Math.max(0, Math.min(1440, Math.round(dto.cooldownMinutes ?? 15)));
    const isActive = dto.isActive !== false ? 1 : 0;

    this.sqlite.connection
      .prepare(
        `INSERT INTO alert_rules (
          id, user_id, name, category, min_severity, keywords_json,
          metric_field, metric_min_value, cooldown_minutes, channel_ids_json,
          is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        userId,
        dto.name.trim(),
        dto.category,
        dto.minSeverity,
        JSON.stringify(keywords),
        dto.metricField ?? null,
        dto.metricField ? (dto.metricMinValue ?? null) : null,
        cooldownMinutes,
        JSON.stringify(Array.from(new Set(dto.channelIds ?? []))),
        isActive,
        now,
        now,
      );

    return this.getRuleById(id);
  }

  updateRule(id: string, dto: UpdateAlertRuleDto): AlertRule {
    const existing = this.getRuleById(id);
    const merged: CreateAlertRuleDto = {
      name: dto.name !== undefined ? dto.name : existing.name,
      category: dto.category !== undefined ? dto.category : existing.category,
      minSeverity: dto.minSeverity !== undefined ? dto.minSeverity : existing.minSeverity,
      keywords: dto.keywords !== undefined ? dto.keywords : existing.keywords,
      metricField: dto.metricField !== undefined ? dto.metricField : existing.metricField,
      metricMinValue:
        dto.metricMinValue !== undefined ? dto.metricMinValue : existing.metricMinValue,
      cooldownMinutes:
        dto.cooldownMinutes !== undefined ? dto.cooldownMinutes : existing.cooldownMinutes,
      channelIds: dto.channelIds !== undefined ? dto.channelIds : existing.channelIds,
      isActive: dto.isActive !== undefined ? dto.isActive : existing.isActive,
    };

    this.validateRulePayload(merged);

    const now = new Date().toISOString();
    const keywords = this.normalizeKeywords(merged.keywords ?? []);
    const cooldownMinutes = Math.max(0, Math.min(1440, Math.round(merged.cooldownMinutes ?? 15)));

    this.sqlite.connection
      .prepare(
        `UPDATE alert_rules
         SET name = ?, category = ?, min_severity = ?, keywords_json = ?,
             metric_field = ?, metric_min_value = ?, cooldown_minutes = ?,
             channel_ids_json = ?, is_active = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        merged.name.trim(),
        merged.category,
        merged.minSeverity,
        JSON.stringify(keywords),
        merged.metricField ?? null,
        merged.metricField ? (merged.metricMinValue ?? null) : null,
        cooldownMinutes,
        JSON.stringify(Array.from(new Set(merged.channelIds ?? []))),
        merged.isActive !== false ? 1 : 0,
        now,
        id,
      );

    return this.getRuleById(id);
  }

  deleteRule(id: string): { deleted: boolean } {
    this.getRuleById(id);
    this.sqlite.connection.prepare('DELETE FROM alert_rules WHERE id = ?').run(id);
    return { deleted: true };
  }

  previewRule(dto: RulePreviewRequestDto) {
    if (!VALID_CATEGORIES.has(dto.category)) {
      throw new BadRequestException(`Invalid category "${dto.category}"`);
    }
    if (!VALID_SEVERITIES.has(dto.minSeverity)) {
      throw new BadRequestException(`Invalid minSeverity "${dto.minSeverity}"`);
    }

    const rows = this.sqlite.connection
      .prepare('SELECT * FROM world_events ORDER BY occurred_at DESC LIMIT 50')
      .all() as unknown as WorldEventRow[];

    const events: WorldEvent[] = rows.map((row) => ({
      id: row.id,
      source: row.source,
      externalId: row.external_id,
      category: row.category,
      severity: row.severity,
      title: row.title,
      summary: row.summary,
      region: row.region,
      url: row.url,
      metrics: JSON.parse(row.metrics_json),
      tags: JSON.parse(row.tags_json),
      occurredAt: row.occurred_at,
      ingestedAt: row.ingested_at,
    }));

    const matches = events
      .map((event) => {
        const result = this.matcher.evaluate(
          {
            category: dto.category,
            minSeverity: dto.minSeverity,
            keywords: dto.keywords ?? [],
            metricField: dto.metricField ?? null,
            metricMinValue: dto.metricMinValue ?? null,
            isActive: true,
          },
          event,
          { ignoreActiveFlag: true },
        );
        return { event, ...result };
      })
      .filter((item) => item.matched);

    return {
      evaluatedCount: events.length,
      matchedCount: matches.length,
      matches: matches.slice(0, 12),
    };
  }

  private validateRulePayload(dto: CreateAlertRuleDto): void {
    const errors: Record<string, string> = {};
    if (!dto.name || !dto.name.trim()) {
      errors.name = 'Rule name is required.';
    }
    if (!VALID_CATEGORIES.has(dto.category)) {
      errors.category = 'Invalid category.';
    }
    if (!VALID_SEVERITIES.has(dto.minSeverity)) {
      errors.minSeverity = 'Invalid minimum severity.';
    }
    if (!Array.isArray(dto.channelIds) || dto.channelIds.length === 0) {
      errors.channelIds = 'Select at least one notification channel.';
    } else {
      const uniqueIds = Array.from(new Set(dto.channelIds));
      const placeholders = uniqueIds.map(() => '?').join(', ');
      const existingRows = this.sqlite.connection
        .prepare(`SELECT id FROM user_channels WHERE id IN (${placeholders})`)
        .all(...uniqueIds) as Array<{ id: string }>;
      if (existingRows.length !== uniqueIds.length) {
        errors.channelIds = 'One or more selected notification channels do not exist.';
      }
    }
    if (dto.metricField && (dto.metricMinValue === null || dto.metricMinValue === undefined || Number.isNaN(Number(dto.metricMinValue)))) {
      errors.metricMinValue = 'Provide a numeric threshold value when a metric filter is selected.';
    }
    if (dto.cooldownMinutes !== undefined && (Number.isNaN(Number(dto.cooldownMinutes)) || dto.cooldownMinutes < 0)) {
      errors.cooldownMinutes = 'Cooldown minutes must be 0 or greater.';
    }

    if (Object.keys(errors).length > 0) {
      throw new BadRequestException({ message: 'Rule validation failed.', errors });
    }
  }

  private normalizeKeywords(keywords: string[]): string[] {
    return Array.from(
      new Set(
        keywords
          .map((k) => k.trim())
          .filter((k) => k.length > 0),
      ),
    );
  }

  private mapRow(row: AlertRuleRow): AlertRule {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      category: row.category,
      minSeverity: row.min_severity,
      keywords: JSON.parse(row.keywords_json) as string[],
      metricField: row.metric_field,
      metricMinValue: row.metric_min_value,
      cooldownMinutes: row.cooldown_minutes,
      channelIds: JSON.parse(row.channel_ids_json) as string[],
      isActive: row.is_active === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
