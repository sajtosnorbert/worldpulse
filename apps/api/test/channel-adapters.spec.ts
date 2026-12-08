import { EmailChannelAdapter } from '../src/channels/adapters/email.adapter';
import { SlackChannelAdapter } from '../src/channels/adapters/slack.adapter';
import { WebhookChannelAdapter } from '../src/channels/adapters/webhook.adapter';
import { NotificationChannelAdapter } from '../src/channels/channel-adapter.interface';
import { AlertRule, WorldEvent } from '@world-alert/shared';

describe('NotificationChannelAdapter Contract & Security Tests', () => {
  const emailAdapter = new EmailChannelAdapter();
  const slackAdapter = new SlackChannelAdapter();
  const webhookAdapter = new WebhookChannelAdapter();
  const allAdapters: NotificationChannelAdapter[] = [emailAdapter, slackAdapter, webhookAdapter];

  const sampleEvent: WorldEvent = {
    id: 'ev-100',
    source: 'simulator',
    externalId: 'sim-100',
    category: 'natural_disaster',
    severity: 'critical',
    title: 'M 7.1 Earthquake off Sendai',
    summary: 'Tsunami warning issued for coastal areas.',
    region: 'Japan',
    url: 'https://earthquake.usgs.gov/earthquakes/map/',
    metrics: { magnitude: 7.1, tsunami: true },
    tags: ['earthquake', 'tsunami'],
    occurredAt: new Date().toISOString(),
    ingestedAt: new Date().toISOString(),
  };

  const sampleRule: AlertRule = {
    id: 'rule-100',
    userId: 'user-1',
    name: 'Critical Disasters',
    category: 'natural_disaster',
    minSeverity: 'high',
    keywords: [],
    regionFilter: null,
    metricField: null,
    metricMinValue: null,
    cooldownMinutes: 10,
    channelIds: ['ch-1'],
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  it('every registered adapter exposes valid descriptor metadata and non-empty configSchema', () => {
    for (const adapter of allAdapters) {
      expect(adapter.descriptor.type).toBeTruthy();
      expect(adapter.descriptor.displayName).toBeTruthy();
      expect(adapter.descriptor.configSchema.length).toBeGreaterThan(0);
      for (const field of adapter.descriptor.configSchema) {
        expect(field.key).toBeTruthy();
        expect(field.label).toBeTruthy();
      }
    }
  });

  it('EmailChannelAdapter validates email format and renders email preview', async () => {
    expect(emailAdapter.validateConfig({ recipientEmail: 'not-an-email' }).valid).toBe(false);
    expect(
      emailAdapter.validateConfig({ recipientEmail: 'ops@example.com', deliveryMode: 'sandbox' })
        .valid,
    ).toBe(true);

    const res = await emailAdapter.send(sampleEvent, sampleRule, {
      recipientEmail: 'ops@example.com',
      deliveryMode: 'sandbox',
    });
    expect(res.success).toBe(true);
    expect(res.rendered.format).toBe('email');
    expect(res.rendered.subject).toContain('[CRITICAL]');
  });

  it('SlackChannelAdapter enforces hooks.slack.com HTTPS and blocks SSRF URLs', () => {
    expect(
      slackAdapter.validateConfig({
        channelName: '#ops',
        webhookUrl: 'http://hooks.slack.com/services/T/B/X',
      }).valid,
    ).toBe(false);

    expect(
      slackAdapter.validateConfig({
        channelName: '#ops',
        webhookUrl: 'https://169.254.169.254/latest/meta-data/',
      }).valid,
    ).toBe(false);

    expect(
      slackAdapter.validateConfig({
        channelName: '#ops',
        webhookUrl: 'https://evil.example.com/hook',
      }).valid,
    ).toBe(false);

    expect(
      slackAdapter.validateConfig({
        channelName: '#ops',
        webhookUrl: 'https://hooks.slack.com/services/T123/B456/SECRET',
      }).valid,
    ).toBe(true);
  });

  it('SlackChannelAdapter includes <!channel> mention on critical alerts when configured', async () => {
    const res = await slackAdapter.send(sampleEvent, sampleRule, {
      channelName: '#incidents',
      webhookUrl: 'https://hooks.slack.com/services/T123/B456/SECRET',
      deliveryMode: 'sandbox',
      mentionChannel: true,
    });

    expect(res.success).toBe(true);
    expect(res.rendered.format).toBe('slack_blocks');
    const blocks = res.rendered.payload.blocks as Array<{ text?: { text?: string } }>;
    expect(JSON.stringify(blocks)).toContain('<!channel>');
  });

  it('WebhookChannelAdapter blocks localhost, RFC1918 private IPs, and IPv6/mapped SSRF bypasses', () => {
    for (const unsafeUrl of [
      'https://localhost/hook',
      'https://127.0.0.1/hook',
      'https://10.0.0.5/hook',
      'https://100.64.0.1/hook',
      'https://192.168.1.10/hook',
      'https://169.254.169.254/latest',
      'https://[::1]/hook',
      'https://[::ffff:127.0.0.1]/hook',
      'https://[fe80::1]/hook',
      'https://[fc00::1]/hook',
      'http://hooks.example.com/plain',
    ]) {
      expect(webhookAdapter.validateConfig({ endpointUrl: unsafeUrl }).valid).toBe(false);
    }

    expect(
      webhookAdapter.validateConfig({
        endpointUrl: 'https://hooks.example.com/alerts',
        deliveryMode: 'sandbox',
      }).valid,
    ).toBe(true);
  });

  it('supports simulateFailure flag deterministically for retry testing', async () => {
    const res = await webhookAdapter.send(sampleEvent, sampleRule, {
      endpointUrl: 'https://hooks.example.com/alerts',
      deliveryMode: 'sandbox',
      simulateFailure: true,
    });
    expect(res.success).toBe(false);
    expect(res.error).toContain('Simulated HTTP 504');
  });
});
