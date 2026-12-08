import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AlertRule, SendResult, UserChannel, WorldEvent } from '../common/types/domain.types';
import { DEFAULT_DEMO_USER_ID, SqliteService } from '../database/sqlite.service';
import { ChannelRegistryService } from './channel-registry.service';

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

    return rows.map((row) => this.mapRow(row));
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
    if (!dto.label || !dto.label.trim()) {
      throw new BadRequestException({ message: 'Validation failed', errors: { label: 'Label is required.' } });
    }

    const adapter = this.registry.getAdapter(dto.channelType);
    const validation = adapter.validateConfig(dto.config ?? {});
    if (!validation.valid) {
      throw new BadRequestException({
        message: 'Channel configuration validation failed.',
        errors: validation.errors,
      });
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    const isActive = dto.isActive !== false ? 1 : 0;

    this.sqlite.connection
      .prepare(
        `INSERT INTO user_channels (id, user_id, channel_type, label, config_json, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, userId, dto.channelType, dto.label.trim(), JSON.stringify(dto.config), isActive, now, now);

    return this.getChannelById(id);
  }

  updateChannel(id: string, dto: UpdateUserChannelDto): UserChannel {
    const existing = this.getChannelById(id);
    const nextLabel = dto.label !== undefined ? dto.label.trim() : existing.label;
    if (!nextLabel) {
      throw new BadRequestException({ message: 'Validation failed', errors: { label: 'Label cannot be empty.' } });
    }

    const nextConfig = dto.config !== undefined ? dto.config : existing.config;
    const adapter = this.registry.getAdapter(existing.channelType);
    const validation = adapter.validateConfig(nextConfig);
    if (!validation.valid) {
      throw new BadRequestException({
        message: 'Channel configuration validation failed.',
        errors: validation.errors,
      });
    }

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

  deleteChannel(id: string): { deleted: boolean } {
    this.getChannelById(id);
    this.sqlite.connection.prepare('DELETE FROM user_channels WHERE id = ?').run(id);

    // Cleanly detach deleted channel ID from any alert rules referencing it
    const rules = this.sqlite.connection
      .prepare('SELECT id, channel_ids_json FROM alert_rules')
      .all() as Array<{ id: string; channel_ids_json: string }>;

    const updateRule = this.sqlite.connection.prepare(
      'UPDATE alert_rules SET channel_ids_json = ?, updated_at = ? WHERE id = ?',
    );
    const now = new Date().toISOString();
    for (const rule of rules) {
      const ids = JSON.parse(rule.channel_ids_json) as string[];
      if (ids.includes(id)) {
        updateRule.run(JSON.stringify(ids.filter((cid) => cid !== id)), now, rule.id);
      }
    }

    return { deleted: true };
  }

  async sendTestNotification(id: string): Promise<SendResult> {
    const channel = this.getChannelById(id);
    if (!this.registry.isGloballyEnabled(channel.channelType)) {
      return {
        success: false,
        mode: 'sandbox',
        rendered: {
          format: channel.channelType === 'slack' ? 'slack_blocks' : channel.channelType === 'webhook' ? 'webhook_json' : 'email',
          previewText: 'Blocked by global channel kill switch',
          payload: {},
        },
        error: `Channel type "${channel.channelType}" is currently disabled globally by an administrator.`,
      };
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
      metricField: null,
      metricMinValue: null,
      cooldownMinutes: 0,
      channelIds: [channel.id],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    return adapter.send(syntheticEvent, syntheticRule, channel.config);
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
