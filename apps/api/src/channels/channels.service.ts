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
  ChannelHealthSummary,
  CreateUserChannelDto,
  DeleteResponse,
  SendResult,
  UpdateUserChannelDto,
  UserChannel,
  WorldEvent,
} from '@world-alert/shared';
import { DEFAULT_DEMO_USER_ID, SqliteService } from '../database/sqlite.service';
import { ChannelRegistryService } from './channel-registry.service';

interface UserChannelRow {
  id: string;
  user_id: string;
  channel_type: string;
  label: string;
  config_json: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class ChannelsService {
  constructor(
    private readonly sqlite: SqliteService,
    private readonly registry: ChannelRegistryService,
  ) {}

  listChannels(userId = DEFAULT_DEMO_USER_ID): UserChannel[] {
    const rows = this.sqlite.connection
      .prepare('SELECT * FROM user_channels WHERE user_id = ? ORDER BY created_at ASC')
      .all(userId) as unknown as UserChannelRow[];

    const healthMap = this.computeHealthByChannel(userId);
    return rows.map((row) => ({
      ...this.mapRow(row),
      health: healthMap.get(row.id) ?? {
        lastSentAt: null,
        sentCount: 0,
        failedCount: 0,
        activeRuleCount: 0,
      },
    }));
  }

  private computeHealthByChannel(userId: string): Map<string, ChannelHealthSummary> {
    const map = new Map<string, ChannelHealthSummary>();
    const ensure = (channelId: string): ChannelHealthSummary => {
      let item = map.get(channelId);
      if (!item) {
        item = { lastSentAt: null, sentCount: 0, failedCount: 0, activeRuleCount: 0 };
        map.set(channelId, item);
      }
      return item;
    };

    const deliveryStats = this.sqlite.connection
      .prepare(
        `SELECT d.user_channel_id,
                SUM(CASE WHEN d.status = 'sent' THEN 1 ELSE 0 END) as sent_count,
                SUM(CASE WHEN d.status = 'failed' THEN 1 ELSE 0 END) as failed_count,
                MAX(CASE WHEN d.status = 'sent' THEN d.sent_at ELSE NULL END) as last_sent_at
         FROM deliveries d
         INNER JOIN user_channels c ON c.id = d.user_channel_id
         WHERE c.user_id = ?
         GROUP BY d.user_channel_id`,
      )
      .all(userId) as Array<{
      user_channel_id: string;
      sent_count: number;
      failed_count: number;
      last_sent_at: string | null;
    }>;

    for (const row of deliveryStats) {
      const h = ensure(row.user_channel_id);
      h.sentCount = Number(row.sent_count ?? 0);
      h.failedCount = Number(row.failed_count ?? 0);
      h.lastSentAt = row.last_sent_at ?? null;
    }

    const activeRules = this.sqlite.connection
      .prepare('SELECT channel_ids_json FROM alert_rules WHERE user_id = ? AND is_active = 1')
      .all(userId) as Array<{ channel_ids_json: string }>;

    for (const r of activeRules) {
      const ids = JSON.parse(r.channel_ids_json) as string[];
      for (const cid of ids) {
        ensure(cid).activeRuleCount += 1;
      }
    }

    return map;
  }

  getChannelById(id: string): UserChannel {
    const row = this.sqlite.connection
      .prepare('SELECT * FROM user_channels WHERE id = ?')
      .get(id) as unknown as UserChannelRow | undefined;

    if (!row) {
      throw new NotFoundException(`Channel "${id}" not found.`);
    }
    return this.mapRow(row);
  }

  createChannel(dto: CreateUserChannelDto, userId = DEFAULT_DEMO_USER_ID): UserChannel {
    const label = dto.label?.trim() ?? '';
    if (!label) {
      throw new BadRequestException({ message: 'Validation failed', errors: { label: 'Label is required.' } });
    }

    const config = dto.config ?? {};
    this.assertValidConfig(dto.channelType, config);

    const id = randomUUID();
    const now = new Date().toISOString();
    const isActive = dto.isActive !== false ? 1 : 0;

    this.sqlite.connection
      .prepare(
        `INSERT INTO user_channels (id, user_id, channel_type, label, config_json, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, userId, dto.channelType, label, JSON.stringify(config), isActive, now, now);

    return this.getChannelById(id);
  }

  updateChannel(id: string, dto: UpdateUserChannelDto, actor?: AuthUser): UserChannel {
    const existing = this.getChannelById(id);
    if (actor && actor.role !== 'admin' && existing.userId !== actor.id) {
      throw new ForbiddenException('You can only modify your own channels.');
    }
    const nextLabel = dto.label !== undefined ? dto.label.trim() : existing.label;
    if (!nextLabel) {
      throw new BadRequestException({ message: 'Validation failed', errors: { label: 'Label cannot be empty.' } });
    }

    const nextConfig = dto.config ?? existing.config;
    this.assertValidConfig(existing.channelType, nextConfig);

    const nextActive = dto.isActive !== undefined ? (dto.isActive ? 1 : 0) : existing.isActive ? 1 : 0;
    const now = new Date().toISOString();

    this.sqlite.connection
      .prepare(
        `UPDATE user_channels
         SET label = ?, config_json = ?, is_active = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(nextLabel, JSON.stringify(nextConfig), nextActive, now, id);

    return this.getChannelById(id);
  }

  deleteChannel(id: string, actor?: AuthUser): DeleteResponse {
    const existing = this.getChannelById(id);
    if (actor && actor.role !== 'admin' && existing.userId !== actor.id) {
      throw new ForbiddenException('You can only delete your own channels.');
    }

    const db = this.sqlite.connection;
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM user_channels WHERE id = ?').run(id);

      // Cleanly detach deleted channel ID from any alert rules owned by this user
      const rules = db
        .prepare('SELECT id, channel_ids_json FROM alert_rules WHERE user_id = ?')
        .all(existing.userId) as Array<{ id: string; channel_ids_json: string }>;

      const updateRule = db.prepare(
        'UPDATE alert_rules SET channel_ids_json = ?, updated_at = ? WHERE id = ?',
      );
      const now = new Date().toISOString();
      for (const rule of rules) {
        const ids = JSON.parse(rule.channel_ids_json) as string[];
        if (ids.includes(id)) {
          updateRule.run(JSON.stringify(ids.filter((cid) => cid !== id)), now, rule.id);
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { deleted: true };
  }

  async sendTestNotification(id: string, actor?: AuthUser): Promise<SendResult> {
    const channel = this.getChannelById(id);
    if (actor && actor.role !== 'admin' && channel.userId !== actor.id) {
      throw new ForbiddenException('You can only test your own channels.');
    }
    const adapter = this.registry.getAdapter(channel.channelType);
    const now = new Date().toISOString();
    const syntheticEvent: WorldEvent = {
      id: `test-${randomUUID().slice(0, 8)}`,
      source: 'channel_test',
      externalId: `test-${Date.now()}`,
      category: 'breaking_news',
      severity: 'medium',
      title: `Test Alert for "${channel.label}"`,
      summary: 'This is a verification alert confirming your channel configuration and formatting work as expected.',
      region: 'Global',
      url: 'https://earthquake.usgs.gov/',
      metrics: { magnitude: 5.2 },
      tags: ['test', 'verification'],
      occurredAt: now,
      ingestedAt: now,
    };

    const syntheticRule: AlertRule = {
      id: 'rule-channel-test',
      userId: channel.userId,
      name: 'Channel Verification Test',
      category: 'all',
      minSeverity: 'low',
      keywords: [],
      regionFilter: null,
      metricField: null,
      metricMinValue: null,
      cooldownMinutes: 0,
      channelIds: [channel.id],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    if (!this.registry.isGloballyEnabled(channel.channelType)) {
      return {
        success: false,
        mode: 'sandbox',
        rendered: adapter.renderPreview(syntheticEvent, syntheticRule, channel.config),
        error: `Channel type "${channel.channelType}" is currently disabled globally by an administrator.`,
      };
    }

    return adapter.send(syntheticEvent, syntheticRule, channel.config);
  }

  private assertValidConfig(channelType: string, config: Record<string, unknown>): void {
    const adapter = this.registry.getAdapter(channelType);
    const validation = adapter.validateConfig(config);
    if (!validation.valid) {
      throw new BadRequestException({
        message: 'Channel configuration validation failed.',
        errors: validation.errors,
      });
    }
  }

  private mapRow(row: UserChannelRow): UserChannel {
    return {
      id: row.id,
      userId: row.user_id,
      channelType: row.channel_type,
      label: row.label,
      config: JSON.parse(row.config_json) as Record<string, unknown>,
      isActive: row.is_active === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
