import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  AlertRule,
  AuthUser,
  CreateAlertRuleDto,
  DeleteResponse,
  EventSeverity,
  isEventSeverity,
  isRuleCategory,
  MetricField,
  RuleCategory,
  RulePreviewRequestDto,
  RulePreviewResponse,
  UpdateAlertRuleDto,
  WorldEvent,
} from '@world-alert/shared';
import { mapWorldEventRow, WorldEventRow } from '../database/row-mappers';
import { DEFAULT_DEMO_USER_ID, SqliteService } from '../database/sqlite.service';
import { RuleMatcherService } from './rule-matcher.service';

interface AlertRuleRow {
  id: string;
  user_id: string;
  user_name?: string | null;
  user_email?: string | null;
  name: string;
  category: RuleCategory;
  min_severity: EventSeverity;
  keywords_json: string;
  region_filter: string | null;
  metric_field: MetricField | null;
  metric_min_value: number | null;
  cooldown_minutes: number;
  channel_ids_json: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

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
      .prepare(
        `SELECT r.*, u.name as user_name, u.email as user_email
         FROM alert_rules r
         LEFT JOIN users u ON u.id = r.user_id
         ORDER BY r.created_at DESC`,
      )
      .all() as unknown as AlertRuleRow[];

    return rows.map((r) => this.mapRow(r));
  }

  getRuleById(id: string): AlertRule {
    const row = this.sqlite.connection
      .prepare(
        `SELECT r.*, u.name as user_name, u.email as user_email
         FROM alert_rules r
         LEFT JOIN users u ON u.id = r.user_id
         WHERE r.id = ?`,
      )
      .get(id) as unknown as AlertRuleRow | undefined;

    if (!row) {
      throw new NotFoundException(`Alert rule "${id}" not found.`);
    }
    return this.mapRow(row);
  }

  createRule(dto: CreateAlertRuleDto, userId = DEFAULT_DEMO_USER_ID): AlertRule {
    this.validateRulePayload(dto, userId);

    const id = randomUUID();
    const now = new Date().toISOString();
    const p = this.prepareRuleParams(dto);

    this.sqlite.connection
      .prepare(
        `INSERT INTO alert_rules (
          id, user_id, name, category, min_severity, keywords_json, region_filter,
          metric_field, metric_min_value, cooldown_minutes, channel_ids_json,
          is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        userId,
        p.name,
        p.category,
        p.minSeverity,
        p.keywordsJson,
        p.regionFilter,
        p.metricField,
        p.metricMinValue,
        p.cooldownMinutes,
        p.channelIdsJson,
        p.isActive,
        now,
        now,
      );

    return this.getRuleById(id);
  }

  updateRule(id: string, dto: UpdateAlertRuleDto, actor?: AuthUser): AlertRule {
    const existing = this.getRuleById(id);
    if (actor && actor.role !== 'admin' && existing.userId !== actor.id) {
      throw new ForbiddenException('You can only modify your own alert rules.');
    }

    const merged: CreateAlertRuleDto = {
      name: dto.name ?? existing.name,
      category: dto.category ?? existing.category,
      minSeverity: dto.minSeverity ?? existing.minSeverity,
      keywords: dto.keywords ?? existing.keywords,
      regionFilter: dto.regionFilter !== undefined ? dto.regionFilter : existing.regionFilter,
      metricField: dto.metricField !== undefined ? dto.metricField : existing.metricField,
      metricMinValue:
        dto.metricMinValue !== undefined ? dto.metricMinValue : existing.metricMinValue,
      cooldownMinutes: dto.cooldownMinutes ?? existing.cooldownMinutes,
      channelIds: dto.channelIds ?? existing.channelIds,
      isActive: dto.isActive ?? existing.isActive,
    };

    const allowEmptyChannelsOnPause =
      dto.isActive === false && dto.channelIds === undefined && existing.channelIds.length === 0;
    this.validateRulePayload(merged, existing.userId, { allowEmptyChannels: allowEmptyChannelsOnPause });

    const now = new Date().toISOString();
    const p = this.prepareRuleParams(merged);

    this.sqlite.connection
      .prepare(
        `UPDATE alert_rules
         SET name = ?, category = ?, min_severity = ?, keywords_json = ?, region_filter = ?,
             metric_field = ?, metric_min_value = ?, cooldown_minutes = ?,
             channel_ids_json = ?, is_active = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        p.name,
        p.category,
        p.minSeverity,
        p.keywordsJson,
        p.regionFilter,
        p.metricField,
        p.metricMinValue,
        p.cooldownMinutes,
        p.channelIdsJson,
        p.isActive,
        now,
        id,
      );

    return this.getRuleById(id);
  }

  deleteRule(id: string, actor?: AuthUser): DeleteResponse {
    const existing = this.getRuleById(id);
    if (actor && actor.role !== 'admin' && existing.userId !== actor.id) {
      throw new ForbiddenException('You can only delete your own alert rules.');
    }
    this.sqlite.connection.prepare('DELETE FROM alert_rules WHERE id = ?').run(id);
    return { deleted: true };
  }

  previewRule(dto: RulePreviewRequestDto): RulePreviewResponse {
    if (!isRuleCategory(dto.category)) {
      throw new BadRequestException(`Invalid category "${dto.category}"`);
    }
    if (!isEventSeverity(dto.minSeverity)) {
      throw new BadRequestException(`Invalid minSeverity "${dto.minSeverity}"`);
    }

    const rows = this.sqlite.connection
      .prepare('SELECT * FROM world_events ORDER BY occurred_at DESC LIMIT 50')
      .all() as unknown as WorldEventRow[];

    const events: WorldEvent[] = rows.map(mapWorldEventRow);

    const matches = events
      .map((event) => {
        const result = this.matcher.evaluate(
          {
            category: dto.category,
            minSeverity: dto.minSeverity,
            keywords: dto.keywords ?? [],
            regionFilter: dto.regionFilter ?? null,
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

  private validateRulePayload(
    dto: CreateAlertRuleDto,
    ownerUserId?: string,
    options?: { allowEmptyChannels?: boolean },
  ): void {
    const errors: Record<string, string> = {};
    if (!dto.name || !dto.name.trim()) {
      errors.name = 'Rule name is required.';
    }
    if (!isRuleCategory(dto.category)) {
      errors.category = 'Invalid category.';
    }
    if (!isEventSeverity(dto.minSeverity)) {
      errors.minSeverity = 'Invalid minimum severity.';
    }
    if (!Array.isArray(dto.channelIds) || dto.channelIds.length === 0) {
      if (!options?.allowEmptyChannels) {
        errors.channelIds = 'Select at least one notification channel.';
      }
    } else {
      const uniqueIds = Array.from(new Set(dto.channelIds));
      const placeholders = uniqueIds.map(() => '?').join(', ');
      const existingRows = ownerUserId
        ? (this.sqlite.connection
            .prepare(`SELECT id FROM user_channels WHERE user_id = ? AND id IN (${placeholders})`)
            .all(ownerUserId, ...uniqueIds) as Array<{ id: string }>)
        : (this.sqlite.connection
            .prepare(`SELECT id FROM user_channels WHERE id IN (${placeholders})`)
            .all(...uniqueIds) as Array<{ id: string }>);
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

  private prepareRuleParams(dto: CreateAlertRuleDto) {
    const cleanedRegion = dto.regionFilter?.trim() || null;
    return {
      name: dto.name.trim(),
      category: dto.category,
      minSeverity: dto.minSeverity,
      keywordsJson: JSON.stringify(this.normalizeKeywords(dto.keywords ?? [])),
      regionFilter: cleanedRegion,
      metricField: dto.metricField ?? null,
      metricMinValue: dto.metricField ? (dto.metricMinValue ?? null) : null,
      cooldownMinutes: Math.max(0, Math.min(1440, Math.round(dto.cooldownMinutes ?? 15))),
      channelIdsJson: JSON.stringify(Array.from(new Set(dto.channelIds ?? []))),
      isActive: dto.isActive !== false ? 1 : 0,
    };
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
      userName: row.user_name ?? undefined,
      userEmail: row.user_email ?? undefined,
      name: row.name,
      category: row.category,
      minSeverity: row.min_severity,
      keywords: JSON.parse(row.keywords_json) as string[],
      regionFilter: row.region_filter ?? null,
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
