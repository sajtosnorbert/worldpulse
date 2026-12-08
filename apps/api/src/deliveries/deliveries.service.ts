import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NotificationChannelAdapter } from '../channels/channel-adapter.interface';
import { ChannelRegistryService } from '../channels/channel-registry.service';
import { ChannelsService } from '../channels/channels.service';
import {
  AlertRule,
  DeliveryRecord,
  DeliveryStatus,
  EventCategory,
  EventSeverity,
  RenderedNotification,
  UserChannel,
  WorldEvent,
} from '@world-alert/shared';
import { mapWorldEventRow, WorldEventRow } from '../database/row-mappers';
import { DEFAULT_DEMO_USER_ID, SqliteService } from '../database/sqlite.service';
import { RuleMatcherService } from '../rules/rule-matcher.service';
import { RulesService } from '../rules/rules.service';

const DELIVERY_JOIN_SELECT = `
  SELECT d.*,
         r.name as rule_name,
         e.title as event_title,
         e.category as event_category,
         e.severity as event_severity,
         c.label as channel_label
  FROM deliveries d
  LEFT JOIN alert_rules r ON r.id = d.rule_id
  LEFT JOIN world_events e ON e.id = d.event_id
  LEFT JOIN user_channels c ON c.id = d.user_channel_id
`;

interface DeliveryJoinedRow {
  id: string;
  rule_id: string;
  rule_name: string | null;
  event_id: string;
  event_title: string | null;
  event_category: EventCategory | null;
  event_severity: EventSeverity | null;
  user_channel_id: string;
  channel_label: string | null;
  channel_type: string;
  status: DeliveryStatus;
  attempt_count: number;
  last_error: string | null;
  suppression_reason: string | null;
  rendered_payload_json: string | null;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
  read_at: string | null;
}

@Injectable()
export class DeliveriesService {
  constructor(
    private readonly sqlite: SqliteService,
    private readonly rulesService: RulesService,
    private readonly ruleMatcher: RuleMatcherService,
    private readonly channelsService: ChannelsService,
    private readonly registry: ChannelRegistryService,
  ) {}

  async processEventForAllRules(event: WorldEvent): Promise<DeliveryRecord[]> {
    const allRules = this.rulesService.listAllRules();
    const created: DeliveryRecord[] = [];

    for (const rule of allRules) {
      const evaluation = this.ruleMatcher.evaluate(rule, event);
      if (!evaluation.matched) {
        continue;
      }

      for (const channelId of rule.channelIds) {
        const record = await this.dispatchSingle(rule, event, channelId);
        if (record) {
          created.push(record);
        }
      }
    }

    return created;
  }

  private async dispatchSingle(
    rule: AlertRule,
    event: WorldEvent,
    userChannelId: string,
  ): Promise<DeliveryRecord | null> {
    let channel;
    try {
      channel = this.channelsService.getChannelById(userChannelId);
    } catch {
      return null;
    }

    if (!channel.isActive || channel.userId !== rule.userId) {
      return null;
    }

    // Idempotency guard: never deliver the same (rule, event, channel) tuple twice
    const existing = this.sqlite.connection
      .prepare(
        'SELECT id FROM deliveries WHERE rule_id = ? AND event_id = ? AND user_channel_id = ?',
      )
      .get(rule.id, event.id, channel.id) as { id: string } | undefined;

    if (existing) {
      return null;
    }

    const adapter = this.registry.getAdapter(channel.channelType);
    const now = new Date().toISOString();
    const deliveryId = randomUUID();

    // 1. Global channel kill-switch check
    if (!this.registry.isGloballyEnabled(channel.channelType)) {
      return this.recordSuppressedDelivery(
        rule,
        event,
        channel,
        adapter,
        'channel_disabled_globally',
        deliveryId,
        now,
      );
    }

    // 2. Cooldown check per (rule, channel)
    if (rule.cooldownMinutes > 0) {
      const lastSent = this.sqlite.connection
        .prepare(
          `SELECT sent_at FROM deliveries
           WHERE rule_id = ? AND user_channel_id = ? AND status = 'sent' AND sent_at IS NOT NULL
           ORDER BY sent_at DESC LIMIT 1`,
        )
        .get(rule.id, channel.id) as { sent_at: string } | undefined;

      if (lastSent?.sent_at) {
        const elapsedMs = Date.now() - new Date(lastSent.sent_at).getTime();
        if (elapsedMs < rule.cooldownMinutes * 60_000) {
          return this.recordSuppressedDelivery(
            rule,
            event,
            channel,
            adapter,
            'cooldown_active',
            deliveryId,
            now,
          );
        }
      }
    }

    // 3. Dispatch through adapter
    const sendResult = await adapter.send(event, rule, channel.config);
    const status: DeliveryStatus = sendResult.success ? 'sent' : 'failed';

    this.insertDeliveryRow({
      id: deliveryId,
      ruleId: rule.id,
      eventId: event.id,
      userChannelId: channel.id,
      channelType: channel.channelType,
      status,
      attemptCount: 1,
      lastError: sendResult.success ? null : (sendResult.error ?? 'Unknown delivery error'),
      suppressionReason: null,
      renderedPayload: sendResult.rendered,
      createdAt: now,
      updatedAt: now,
      sentAt: sendResult.success ? now : null,
    });

    return this.getDeliveryById(deliveryId);
  }

  async retryDelivery(deliveryId: string): Promise<DeliveryRecord> {
    const existing = this.getDeliveryById(deliveryId);
    if (existing.status === 'sent') {
      throw new BadRequestException('Delivery has already succeeded.');
    }

    if (!this.registry.isGloballyEnabled(existing.channelType)) {
      throw new BadRequestException(
        `Cannot retry: channel "${existing.channelType}" is currently disabled globally.`,
      );
    }

    const rule = this.rulesService.getRuleById(existing.ruleId);
    const channel = this.channelsService.getChannelById(existing.userChannelId);

    const eventRow = this.sqlite.connection
      .prepare('SELECT * FROM world_events WHERE id = ?')
      .get(existing.eventId) as unknown as WorldEventRow | undefined;

    if (!eventRow) {
      throw new NotFoundException(`Associated event "${existing.eventId}" no longer exists.`);
    }

    const event = mapWorldEventRow(eventRow);

    const adapter = this.registry.getAdapter(channel.channelType);
    const result = await adapter.send(event, rule, channel.config);
    const now = new Date().toISOString();
    const nextAttempt = existing.attemptCount + 1;

    this.sqlite.connection
      .prepare(
        `UPDATE deliveries
         SET status = ?, attempt_count = ?, last_error = ?, suppression_reason = NULL,
             rendered_payload_json = ?, updated_at = ?, sent_at = ?
         WHERE id = ?`,
      )
      .run(
        result.success ? 'sent' : 'failed',
        nextAttempt,
        result.success ? null : (result.error ?? 'Retry failed'),
        JSON.stringify(result.rendered),
        now,
        result.success ? now : null,
        deliveryId,
      );

    return this.getDeliveryById(deliveryId);
  }

  listDeliveries(filters?: {
    userId?: string;
    status?: string;
    channelType?: string;
    limit?: number;
  }): DeliveryRecord[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filters?.userId) {
      clauses.push('r.user_id = ?');
      params.push(filters.userId);
    }
    if (filters?.status && filters.status !== 'all') {
      clauses.push('d.status = ?');
      params.push(filters.status);
    }
    if (filters?.channelType && filters.channelType !== 'all') {
      clauses.push('d.channel_type = ?');
      params.push(filters.channelType);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(200, filters?.limit ?? 100));
    params.push(limit);

    const rows = this.sqlite.connection
      .prepare(
        `${DELIVERY_JOIN_SELECT}
         ${where}
         ORDER BY d.created_at DESC
         LIMIT ?`,
      )
      .all(...params) as unknown as DeliveryJoinedRow[];

    return rows.map((row) => this.mapRow(row));
  }

  listUserInbox(userId = DEFAULT_DEMO_USER_ID, status?: string, channelType?: string): DeliveryRecord[] {
    return this.listDeliveries({
      userId,
      status,
      channelType,
      limit: 100,
    });
  }

  markRead(deliveryId: string, userId: string): DeliveryRecord {
    const existing = this.getDeliveryById(deliveryId);
    const ruleOwner = this.sqlite.connection
      .prepare('SELECT user_id FROM alert_rules WHERE id = ?')
      .get(existing.ruleId) as { user_id: string } | undefined;
    const channelOwner = ruleOwner
      ? undefined
      : (this.sqlite.connection
          .prepare('SELECT user_id FROM user_channels WHERE id = ?')
          .get(existing.userChannelId) as { user_id: string } | undefined);

    const ownerId = ruleOwner?.user_id ?? channelOwner?.user_id;
    if (!ownerId || ownerId !== userId) {
      throw new NotFoundException(`Delivery "${deliveryId}" not found.`);
    }

    const now = new Date().toISOString();
    this.sqlite.connection
      .prepare('UPDATE deliveries SET read_at = COALESCE(read_at, ?), updated_at = ? WHERE id = ?')
      .run(now, now, deliveryId);

    return this.getDeliveryById(deliveryId);
  }

  markAllRead(userId: string): { updated: number } {
    const now = new Date().toISOString();
    const res = this.sqlite.connection
      .prepare(
        `UPDATE deliveries
         SET read_at = ?, updated_at = ?
         WHERE read_at IS NULL
           AND rule_id IN (SELECT id FROM alert_rules WHERE user_id = ?)`,
      )
      .run(now, now, userId);

    return { updated: Number(res.changes ?? 0) };
  }

  async retryAllFailed(): Promise<{ attempted: number; succeeded: number; failed: number }> {
    const failedRows = this.sqlite.connection
      .prepare(`SELECT id FROM deliveries WHERE status = 'failed' ORDER BY created_at ASC LIMIT 50`)
      .all() as Array<{ id: string }>;

    let attempted = 0;
    let succeeded = 0;
    let failed = 0;

    for (const row of failedRows) {
      attempted += 1;
      try {
        const res = await this.retryDelivery(row.id);
        if (res.status === 'sent') {
          succeeded += 1;
        } else {
          failed += 1;
        }
      } catch {
        failed += 1;
      }
    }

    return { attempted, succeeded, failed };
  }

  getDeliveryById(id: string): DeliveryRecord {
    const row = this.sqlite.connection
      .prepare(`${DELIVERY_JOIN_SELECT} WHERE d.id = ?`)
      .get(id) as unknown as DeliveryJoinedRow | undefined;

    if (!row) {
      throw new NotFoundException(`Delivery "${id}" not found.`);
    }
    return this.mapRow(row);
  }

  private recordSuppressedDelivery(
    rule: AlertRule,
    event: WorldEvent,
    channel: UserChannel,
    adapter: NotificationChannelAdapter,
    suppressionReason: string,
    deliveryId: string,
    now: string,
  ): DeliveryRecord {
    const preview = adapter.renderPreview(event, rule, channel.config);
    this.insertDeliveryRow({
      id: deliveryId,
      ruleId: rule.id,
      eventId: event.id,
      userChannelId: channel.id,
      channelType: channel.channelType,
      status: 'suppressed',
      attemptCount: 0,
      lastError: null,
      suppressionReason,
      renderedPayload: preview,
      createdAt: now,
      updatedAt: now,
      sentAt: null,
    });
    return this.getDeliveryById(deliveryId);
  }

  private insertDeliveryRow(input: {
    id: string;
    ruleId: string;
    eventId: string;
    userChannelId: string;
    channelType: string;
    status: DeliveryStatus;
    attemptCount: number;
    lastError: string | null;
    suppressionReason: string | null;
    renderedPayload: RenderedNotification;
    createdAt: string;
    updatedAt: string;
    sentAt: string | null;
  }): void {
    this.sqlite.connection
      .prepare(
        `INSERT INTO deliveries (
          id, rule_id, event_id, user_channel_id, channel_type, status,
          attempt_count, last_error, suppression_reason, rendered_payload_json,
          created_at, updated_at, sent_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.id,
        input.ruleId,
        input.eventId,
        input.userChannelId,
        input.channelType,
        input.status,
        input.attemptCount,
        input.lastError,
        input.suppressionReason,
        JSON.stringify(input.renderedPayload),
        input.createdAt,
        input.updatedAt,
        input.sentAt,
      );
  }

  private mapRow(row: DeliveryJoinedRow): DeliveryRecord {
    return {
      id: row.id,
      ruleId: row.rule_id,
      ruleName: row.rule_name ?? undefined,
      eventId: row.event_id,
      eventTitle: row.event_title ?? undefined,
      eventCategory: row.event_category ?? undefined,
      eventSeverity: row.event_severity ?? undefined,
      userChannelId: row.user_channel_id,
      channelLabel: row.channel_label ?? undefined,
      channelType: row.channel_type,
      status: row.status,
      attemptCount: row.attempt_count,
      lastError: row.last_error,
      suppressionReason: row.suppression_reason,
      renderedPayload: row.rendered_payload_json
        ? (JSON.parse(row.rendered_payload_json) as RenderedNotification)
        : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      sentAt: row.sent_at,
      readAt: row.read_at ?? null,
    };
  }
}
