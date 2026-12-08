import { Injectable } from '@nestjs/common';
import type {
  AdminOverview,
  LiveSourceKey,
  SimulateEventDto,
  UpdateAutoPollDto,
} from '@world-alert/shared';
import { ChannelRegistryService } from '../channels/channel-registry.service';
import { SqliteService } from '../database/sqlite.service';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { EventsService } from '../events/events.service';
import { RealtimeService } from '../events/realtime.service';
import { RulesService } from '../rules/rules.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly sqlite: SqliteService,
    private readonly channelRegistry: ChannelRegistryService,
    private readonly deliveriesService: DeliveriesService,
    private readonly eventsService: EventsService,
    private readonly rulesService: RulesService,
    private readonly realtime: RealtimeService,
  ) {}

  getOverview(): AdminOverview {
    const db = this.sqlite.connection;
    const totalEvents = (db.prepare('SELECT COUNT(*) as c FROM world_events').get() as { c: number }).c;
    const totalRules = (db.prepare('SELECT COUNT(*) as c FROM alert_rules').get() as { c: number }).c;
    const activeRules = (db.prepare('SELECT COUNT(*) as c FROM alert_rules WHERE is_active = 1').get() as { c: number }).c;
    const activeChannels = (db.prepare('SELECT COUNT(*) as c FROM user_channels WHERE is_active = 1').get() as { c: number }).c;

    const statusRows = db
      .prepare('SELECT status, COUNT(*) as c FROM deliveries GROUP BY status')
      .all() as Array<{ status: string; c: number }>;

    const counts: Record<string, number> = { sent: 0, failed: 0, suppressed: 0 };
    for (const row of statusRows) {
      counts[row.status] = row.c;
    }

    const attempted = counts.sent + counts.failed;
    const successRate = attempted > 0 ? Number(((counts.sent / attempted) * 100).toFixed(1)) : 100;

    return {
      kpis: {
        totalEvents,
        totalRules,
        activeRules,
        activeChannels,
        deliveriesSent: counts.sent,
        deliveriesFailed: counts.failed,
        deliveriesSuppressed: counts.suppressed,
        successRate,
      },
      channelSettings: this.channelRegistry.listChannelTypes(),
      recentSourceRuns: this.eventsService.listSourceRuns(12),
      autoPoll: this.eventsService.getAutoPollStatus(),
    };
  }

  toggleGlobalChannel(channelType: string, globallyEnabled: boolean) {
    const updated = this.channelRegistry.setGloballyEnabled(channelType, globallyEnabled);
    this.realtime.emit(
      'channel_toggled',
      `${channelType} ${globallyEnabled ? 'enabled' : 'halted'}`,
    );
    return updated;
  }

  pollUsgs() {
    return this.eventsService.pollUsgsFeed();
  }

  pollSource(source: LiveSourceKey) {
    return this.eventsService.pollSource(source);
  }

  pollAllSources() {
    return this.eventsService.pollAllSources();
  }

  updateAutoPoll(dto: UpdateAutoPollDto) {
    return this.eventsService.updateAutoPoll(dto.enabled, dto.intervalSeconds);
  }

  simulateEvent(dto: SimulateEventDto) {
    return this.eventsService.simulateEvent(dto);
  }

  listDeliveries(status?: string, channelType?: string) {
    return this.deliveriesService.listDeliveries({ status, channelType, limit: 150 });
  }

  async retryDelivery(id: string) {
    const updated = await this.deliveriesService.retryDelivery(id);
    this.realtime.emit('delivery_updated', `Retry ${updated.status}`);
    return updated;
  }

  async retryAllFailed() {
    const summary = await this.deliveriesService.retryAllFailed();
    if (summary.attempted > 0) {
      this.realtime.emit(
        'delivery_updated',
        `Bulk retry: ${summary.succeeded}/${summary.attempted} succeeded`,
      );
    }
    return summary;
  }

  listAllRules() {
    return this.rulesService.listAllRules();
  }

  toggleRuleAsAdmin(ruleId: string, isActive: boolean) {
    const updated = this.rulesService.updateRule(ruleId, { isActive });
    this.realtime.emit('rule_updated', `Admin ${isActive ? 'enabled' : 'paused'} "${updated.name}"`);
    return updated;
  }
}
