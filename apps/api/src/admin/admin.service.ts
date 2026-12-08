import { Injectable } from '@nestjs/common';
import type { AdminOverview, SimulateEventDto } from '@world-alert/shared';
import { ChannelRegistryService } from '../channels/channel-registry.service';
import { SqliteService } from '../database/sqlite.service';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { EventsService } from '../events/events.service';
import { RulesService } from '../rules/rules.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly sqlite: SqliteService,
    private readonly channelRegistry: ChannelRegistryService,
    private readonly deliveriesService: DeliveriesService,
    private readonly eventsService: EventsService,
    private readonly rulesService: RulesService,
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
      recentSourceRuns: this.eventsService.listSourceRuns(10),
    };
  }

  toggleGlobalChannel(channelType: string, globallyEnabled: boolean) {
    return this.channelRegistry.setGloballyEnabled(channelType, globallyEnabled);
  }

  pollUsgs() {
    return this.eventsService.pollUsgsFeed();
  }

  simulateEvent(dto: SimulateEventDto) {
    return this.eventsService.simulateEvent(dto);
  }

  listDeliveries(status?: string, channelType?: string) {
    return this.deliveriesService.listDeliveries({ status, channelType, limit: 150 });
  }

  retryDelivery(id: string) {
    return this.deliveriesService.retryDelivery(id);
  }

  listAllRules() {
    return this.rulesService.listAllRules();
  }
}
