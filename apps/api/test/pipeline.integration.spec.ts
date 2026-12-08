import { EmailChannelAdapter } from '../src/channels/adapters/email.adapter';
import { SlackChannelAdapter } from '../src/channels/adapters/slack.adapter';
import { WebhookChannelAdapter } from '../src/channels/adapters/webhook.adapter';
import { ChannelRegistryService } from '../src/channels/channel-registry.service';
import { ChannelsService } from '../src/channels/channels.service';
import { SqliteService } from '../src/database/sqlite.service';
import { DeliveriesService } from '../src/deliveries/deliveries.service';
import { EventsService } from '../src/events/events.service';
import { UsgsSourceService } from '../src/events/usgs-source.service';
import { RuleMatcherService } from '../src/rules/rule-matcher.service';
import { RulesService } from '../src/rules/rules.service';

describe('Alerting Pipeline Integration (in-memory node:sqlite)', () => {
  let sqlite: SqliteService;
  let registry: ChannelRegistryService;
  let channelsService: ChannelsService;
  let rulesService: RulesService;
  let deliveriesService: DeliveriesService;
  let eventsService: EventsService;
  let usgsSource: UsgsSourceService;

  beforeEach(() => {
    sqlite = new SqliteService(':memory:');
    sqlite.init();
    registry = new ChannelRegistryService(
      [new EmailChannelAdapter(), new SlackChannelAdapter(), new WebhookChannelAdapter()],
      sqlite,
    );
    channelsService = new ChannelsService(sqlite, registry);
    const matcher = new RuleMatcherService();
    rulesService = new RulesService(sqlite, matcher);
    deliveriesService = new DeliveriesService(
      sqlite,
      rulesService,
      matcher,
      channelsService,
      registry,
    );
    usgsSource = new UsgsSourceService();
    eventsService = new EventsService(sqlite, usgsSource, deliveriesService);
  });

  afterEach(() => {
    sqlite.onModuleDestroy();
  });

  it('deduplicates events by (source, externalId) and delivers once per channel', async () => {
    const email = channelsService.createChannel({
      channelType: 'email',
      label: 'Primary Email',
      config: { recipientEmail: 'test@example.com', deliveryMode: 'sandbox' },
    });

    rulesService.createRule({
      name: 'Breaking News',
      category: 'breaking_news',
      minSeverity: 'high',
      cooldownMinutes: 0,
      channelIds: [email.id],
    });

    const first = await eventsService.simulateEvent({
      externalId: 'dup-check-1',
      category: 'breaking_news',
      severity: 'critical',
      title: 'Subsea cable outage',
      summary: 'Major outage reported.',
    });

    const second = await eventsService.simulateEvent({
      externalId: 'dup-check-1',
      category: 'breaking_news',
      severity: 'critical',
      title: 'Subsea cable outage',
      summary: 'Major outage reported.',
    });

    expect(first.inserted).toBe(true);
    expect(first.deliveries).toHaveLength(1);
    expect(first.deliveries[0].status).toBe('sent');

    expect(second.inserted).toBe(false);
    expect(second.deliveries).toHaveLength(0);
    expect(deliveriesService.listDeliveries()).toHaveLength(1);
  });

  it('enforces cooldown suppression when a second matching event arrives too quickly', async () => {
    const slack = channelsService.createChannel({
      channelType: 'slack',
      label: '#ops',
      config: {
        channelName: '#ops',
        webhookUrl: 'https://hooks.slack.com/services/T1/B1/KEY',
        deliveryMode: 'sandbox',
      },
    });

    rulesService.createRule({
      name: 'Market Volatility',
      category: 'market_movement',
      minSeverity: 'high',
      cooldownMinutes: 30,
      channelIds: [slack.id],
    });

    const first = await eventsService.simulateEvent({
      category: 'market_movement',
      severity: 'high',
      title: 'NVDA -5%',
      summary: 'Drop 1',
      metrics: { percentChange: -5 },
    });
    const second = await eventsService.simulateEvent({
      category: 'market_movement',
      severity: 'critical',
      title: 'NVDA -8%',
      summary: 'Drop 2',
      metrics: { percentChange: -8 },
    });

    expect(first.deliveries[0].status).toBe('sent');
    expect(second.deliveries[0].status).toBe('suppressed');
    expect(second.deliveries[0].suppressionReason).toBe('cooldown_active');
  });

  it('respects global channel kill switch without affecting other channels', async () => {
    const email = channelsService.createChannel({
      channelType: 'email',
      label: 'Email',
      config: { recipientEmail: 'a@b.com', deliveryMode: 'sandbox' },
    });
    const slack = channelsService.createChannel({
      channelType: 'slack',
      label: 'Slack',
      config: {
        channelName: '#ops',
        webhookUrl: 'https://hooks.slack.com/services/T1/B1/KEY',
        deliveryMode: 'sandbox',
      },
    });

    rulesService.createRule({
      name: 'All Critical',
      category: 'all',
      minSeverity: 'critical',
      cooldownMinutes: 0,
      channelIds: [email.id, slack.id],
    });

    registry.setGloballyEnabled('slack', false);

    const res = await eventsService.simulateEvent({
      category: 'natural_disaster',
      severity: 'critical',
      title: 'M 7.0 Quake',
      summary: 'Major quake',
      metrics: { magnitude: 7.0 },
    });

    const emailDelivery = res.deliveries.find((d) => d.channelType === 'email');
    const slackDelivery = res.deliveries.find((d) => d.channelType === 'slack');

    expect(emailDelivery?.status).toBe('sent');
    expect(slackDelivery?.status).toBe('suppressed');
    expect(slackDelivery?.suppressionReason).toBe('channel_disabled_globally');
  });

  it('supports Admin Retry recovery after a channel failure is resolved', async () => {
    const webhook = channelsService.createChannel({
      channelType: 'webhook',
      label: 'Pager Webhook',
      config: {
        endpointUrl: 'https://hooks.example.com/pager',
        deliveryMode: 'sandbox',
        simulateFailure: true,
      },
    });

    rulesService.createRule({
      name: 'Critical Alerts',
      category: 'breaking_news',
      minSeverity: 'high',
      cooldownMinutes: 0,
      channelIds: [webhook.id],
    });

    const res = await eventsService.simulateEvent({
      category: 'breaking_news',
      severity: 'critical',
      title: 'Cloud region outage',
      summary: 'EU-WEST degraded.',
    });

    expect(res.deliveries[0].status).toBe('failed');
    expect(res.deliveries[0].attemptCount).toBe(1);

    // Fix channel failure flag, then retry from Admin
    channelsService.updateChannel(webhook.id, {
      config: {
        endpointUrl: 'https://hooks.example.com/pager',
        deliveryMode: 'sandbox',
        simulateFailure: false,
      },
    });

    const retried = await deliveriesService.retryDelivery(res.deliveries[0].id);
    expect(retried.status).toBe('sent');
    expect(retried.attemptCount).toBe(2);
    expect(retried.lastError).toBeNull();
  });

  it('normalizes real USGS feature with null alert color and [lng, lat, depth] order correctly', () => {
    const normalized = usgsSource.normalizeFeature({
      id: 'us6000ugxt',
      properties: {
        mag: 5.0,
        place: '120 km SSW of Kokopo, Papua New Guinea',
        time: 1796706724543,
        url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us6000ugxt',
        alert: null,
        tsunami: 0,
        status: 'reviewed',
        title: 'M 5.0 - 120 km SSW of Kokopo, Papua New Guinea',
      },
      geometry: {
        coordinates: [151.7435, -5.2975, 57.432],
      },
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.severity).toBe('medium');
    expect(normalized?.region).toBe('Papua New Guinea');
    expect(normalized?.metrics.latitude).toBe(-5.2975);
    expect(normalized?.metrics.longitude).toBe(151.7435);
    expect(normalized?.metrics.depthKm).toBe(57.4);
  });

  it('rejects creating an alert rule referencing nonexistent channel IDs', () => {
    expect(() =>
      rulesService.createRule({
        name: 'Orphan Channel Rule',
        category: 'breaking_news',
        minSeverity: 'high',
        channelIds: ['ch-does-not-exist'],
      }),
    ).toThrow();
  });
});
