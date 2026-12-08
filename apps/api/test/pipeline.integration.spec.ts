import { AuthService } from '../src/auth/auth.service';
import { EmailChannelAdapter } from '../src/channels/adapters/email.adapter';
import { SlackChannelAdapter } from '../src/channels/adapters/slack.adapter';
import { WebhookChannelAdapter } from '../src/channels/adapters/webhook.adapter';
import { ChannelRegistryService } from '../src/channels/channel-registry.service';
import { ChannelsService } from '../src/channels/channels.service';
import { MAYA_DEMO_USER_ID, SqliteService } from '../src/database/sqlite.service';
import { DeliveriesService } from '../src/deliveries/deliveries.service';
import { BbcNewsSourceService } from '../src/events/bbc-news-source.service';
import { EventsService } from '../src/events/events.service';
import { MarketsSourceService } from '../src/events/markets-source.service';
import { RealtimeService } from '../src/events/realtime.service';
import { UsgsSourceService } from '../src/events/usgs-source.service';
import { RuleMatcherService } from '../src/rules/rule-matcher.service';
import { RulesService } from '../src/rules/rules.service';

describe('Alerting Pipeline Integration (in-memory node:sqlite)', () => {
  let sqlite: SqliteService;
  let authService: AuthService;
  let registry: ChannelRegistryService;
  let channelsService: ChannelsService;
  let rulesService: RulesService;
  let deliveriesService: DeliveriesService;
  let eventsService: EventsService;
  let usgsSource: UsgsSourceService;
  let bbcSource: BbcNewsSourceService;
  let marketsSource: MarketsSourceService;
  let realtime: RealtimeService;

  beforeEach(() => {
    sqlite = new SqliteService(':memory:');
    sqlite.init();
    authService = new AuthService(sqlite);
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
    bbcSource = new BbcNewsSourceService();
    marketsSource = new MarketsSourceService();
    realtime = new RealtimeService();
    eventsService = new EventsService(
      sqlite,
      usgsSource,
      bbcSource,
      marketsSource,
      deliveriesService,
      realtime,
    );
  });

  afterEach(() => {
    eventsService.onModuleDestroy();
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

  it('authenticates demo users, isolates user rules/channels, and allows Admin oversight', () => {
    const alexSession = authService.login('alex@worldpulse.dev', 'demo1234');
    const mayaSession = authService.login('maya@worldpulse.dev', 'demo1234');
    const adminSession = authService.login('admin@worldpulse.dev', 'admin1234');

    expect(alexSession.user.role).toBe('user');
    expect(adminSession.user.role).toBe('admin');
    expect(authService.resolveSession(alexSession.token)?.id).toBe(alexSession.user.id);
    expect(() => authService.login('alex@worldpulse.dev', 'wrong')).toThrow();

    const mayaChannel = channelsService.createChannel(
      {
        channelType: 'email',
        label: 'Maya Email',
        config: { recipientEmail: 'maya@example.com', deliveryMode: 'sandbox' },
      },
      MAYA_DEMO_USER_ID,
    );
    const mayaRule = rulesService.createRule(
      {
        name: 'Maya Only Rule',
        category: 'market_movement',
        minSeverity: 'high',
        channelIds: [mayaChannel.id],
      },
      MAYA_DEMO_USER_ID,
    );

    // Alex cannot modify Maya's rule or channel
    expect(() => rulesService.updateRule(mayaRule.id, { isActive: false }, alexSession.user)).toThrow();
    expect(() => channelsService.deleteChannel(mayaChannel.id, alexSession.user)).toThrow();

    // Ops Admin CAN pause Maya's rule
    const paused = rulesService.updateRule(mayaRule.id, { isActive: false }, adminSession.user);
    expect(paused.isActive).toBe(false);

    // Logout invalidates token
    authService.logout(mayaSession.token);
    expect(authService.resolveSession(mayaSession.token)).toBeNull();
  });

  it('persists light/dark theme preferences independently per user', () => {
    const alexSession = authService.login('alex@worldpulse.dev', 'demo1234');
    const mayaSession = authService.login('maya@worldpulse.dev', 'demo1234');

    expect(alexSession.user.theme).toBe('dark');
    expect(mayaSession.user.theme).toBe('dark');

    const updatedAlex = authService.updateTheme(alexSession.user.id, 'light');
    expect(updatedAlex.theme).toBe('light');

    // Re-login confirms Alex gets 'light' while Maya stays 'dark'
    expect(authService.login('alex@worldpulse.dev', 'demo1234').user.theme).toBe('light');
    expect(authService.login('maya@worldpulse.dev', 'demo1234').user.theme).toBe('dark');
    expect(() => authService.updateTheme(alexSession.user.id, 'neon' as 'dark')).toThrow();
  });

  it('parses BBC World RSS XML and CoinGecko market snapshots deterministically', () => {
    const sampleXml = `
      <rss><channel>
        <item>
          <title><![CDATA[Emergency blackout hits major European power grid]]></title>
          <description><![CDATA[Grid operators report widespread outage across Europe.]]></description>
          <link>https://www.bbc.co.uk/news/world-europe-123</link>
          <guid>bbc-guid-123</guid>
          <pubDate>Tue, 08 Dec 2026 10:00:00 GMT</pubDate>
        </item>
      </channel></rss>
    `;
    const newsEvents = bbcSource.parseRssXml(sampleXml);
    expect(newsEvents).toHaveLength(1);
    expect(newsEvents[0].category).toBe('breaking_news');
    expect(newsEvents[0].severity).toBe('critical');
    expect(newsEvents[0].region).toBe('Europe');

    const marketEvent = marketsSource.normalizeCoinGeckoItem({
      id: 'bitcoin',
      symbol: 'btc',
      name: 'Bitcoin',
      current_price: 94250.5,
      price_change_percentage_24h: -6.42,
    });
    expect(marketEvent).not.toBeNull();
    expect(marketEvent?.category).toBe('market_movement');
    expect(marketEvent?.severity).toBe('high');
    expect(marketEvent?.metrics.ticker).toBe('BTC');
    expect(marketEvent?.metrics.percentChange).toBe(-6.42);
  });

  it('tracks channel health, inbox read state, and bulk retries all failed deliveries', async () => {
    const webhook = channelsService.createChannel({
      channelType: 'webhook',
      label: 'Flaky Hook',
      config: {
        endpointUrl: 'https://hooks.example.com/flaky',
        deliveryMode: 'sandbox',
        simulateFailure: true,
      },
    });
    rulesService.createRule({
      name: 'Catch All',
      category: 'all',
      minSeverity: 'low',
      cooldownMinutes: 0,
      channelIds: [webhook.id],
    });

    const sim = await eventsService.simulateEvent({
      category: 'breaking_news',
      severity: 'high',
      title: 'Port outage',
      summary: 'Operations halted.',
    });
    expect(sim.deliveries[0].status).toBe('failed');
    expect(sim.deliveries[0].readAt).toBeNull();

    // Mark read works
    const readDelivery = deliveriesService.markRead(sim.deliveries[0].id, 'user-demo-1');
    expect(readDelivery.readAt).toBeTruthy();

    // Channel health reflects 1 failed delivery + 1 active rule
    const channels = channelsService.listChannels('user-demo-1');
    expect(channels[0].health?.failedCount).toBe(1);
    expect(channels[0].health?.activeRuleCount).toBe(1);

    // Fix channel and run bulk retry-all
    channelsService.updateChannel(webhook.id, {
      config: {
        endpointUrl: 'https://hooks.example.com/flaky',
        deliveryMode: 'sandbox',
        simulateFailure: false,
      },
    });
    const bulk = await deliveriesService.retryAllFailed();
    expect(bulk).toEqual({ attempted: 1, succeeded: 1, failed: 0 });
  });

  it('rejects non-http(s) simulated event URLs and allows pausing a rule after its only channel is deleted', async () => {
    await expect(
      eventsService.simulateEvent({
        category: 'breaking_news',
        severity: 'high',
        title: 'XSS test',
        summary: 'Attempted javascript URI',
        url: 'javascript:alert(1)',
      }),
    ).rejects.toThrow(/http/i);

    const ch = channelsService.createChannel({
      channelType: 'email',
      label: 'Disposable Email',
      config: { recipientEmail: 'temp@example.com', deliveryMode: 'sandbox' },
    });
    const rule = rulesService.createRule({
      name: 'Single-Channel Rule',
      category: 'breaking_news',
      minSeverity: 'high',
      channelIds: [ch.id],
    });

    // Deleting the only channel atomically detaches it from the rule
    channelsService.deleteChannel(ch.id);
    const detached = rulesService.getRuleById(rule.id);
    expect(detached.channelIds).toEqual([]);

    // Pausing that orphaned rule still succeeds, while re-activating without a channel is blocked
    const paused = rulesService.updateRule(rule.id, { isActive: false });
    expect(paused.isActive).toBe(false);
    expect(() => rulesService.updateRule(rule.id, { isActive: true })).toThrow();
  });
});
