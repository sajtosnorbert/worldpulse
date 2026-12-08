import { Injectable } from '@nestjs/common';
import {
  AlertRule,
  ChannelTypeDescriptor,
  RenderedNotification,
  SendResult,
  ValidationResult,
  WorldEvent,
} from '../../common/types/domain.types';
import { validateSafeWebhookUrl } from '../../common/utils/url-safety.util';
import { NotificationChannelAdapter } from '../channel-adapter.interface';

@Injectable()
export class SlackChannelAdapter implements NotificationChannelAdapter {
  readonly descriptor: ChannelTypeDescriptor = {
    type: 'slack',
    displayName: 'Slack',
    description: 'Post rich Slack Block Kit alert cards via Incoming Webhooks.',
    icon: 'hash',
    supportsLiveMode: true,
    configSchema: [
      {
        key: 'channelName',
        label: 'Target Slack Channel',
        type: 'text',
        required: true,
        placeholder: '#world-alerts',
        helpText: 'Display label for the destination channel.',
      },
      {
        key: 'webhookUrl',
        label: 'Slack Incoming Webhook URL',
        type: 'url',
        required: true,
        placeholder: 'https://hooks.slack.com/services/T.../B.../...',
        helpText: 'Must be an HTTPS hooks.slack.com webhook URL (SSRF-validated).',
      },
      {
        key: 'deliveryMode',
        label: 'Delivery Mode',
        type: 'select',
        required: true,
        defaultValue: 'sandbox',
        options: [
          { label: 'Sandbox Capture (Block Kit Preview)', value: 'sandbox' },
          { label: 'Live HTTP POST to Slack Webhook', value: 'live' },
        ],
      },
      {
        key: 'mentionChannel',
        label: 'Prepend <!channel> on Critical Events',
        type: 'boolean',
        required: false,
        defaultValue: false,
      },
      {
        key: 'simulateFailure',
        label: 'Simulate Slack 429/500 Error (Testing)',
        type: 'boolean',
        required: false,
        defaultValue: false,
      },
    ],
  };

  validateConfig(config: Record<string, unknown>): ValidationResult {
    const errors: Record<string, string> = {};
    const channelName = typeof config.channelName === 'string' ? config.channelName.trim() : '';
    if (!channelName) {
      errors.channelName = 'Channel display name is required (e.g. #world-alerts).';
    }

    const webhookUrl = typeof config.webhookUrl === 'string' ? config.webhookUrl.trim() : '';
    const urlCheck = validateSafeWebhookUrl(webhookUrl, {
      allowedHosts: ['hooks.slack.com'],
    });
    if (!urlCheck.valid) {
      errors.webhookUrl = urlCheck.error || 'Invalid Slack webhook URL.';
    }

    const mode = config.deliveryMode ?? 'sandbox';
    if (mode !== 'sandbox' && mode !== 'live') {
      errors.deliveryMode = 'Delivery mode must be "sandbox" or "live".';
    }

    return { valid: Object.keys(errors).length === 0, errors };
  }

  renderPreview(
    event: WorldEvent,
    rule: AlertRule,
    config: Record<string, unknown>,
  ): RenderedNotification {
    const channelName = String(config.channelName ?? '#alerts');
    const mention = config.mentionChannel === true && event.severity === 'critical' ? '<!channel> ' : '';

    const metricParts: string[] = [];
    if (event.metrics.magnitude !== undefined) {
      metricParts.push(`M ${event.metrics.magnitude.toFixed(1)}`);
    }
    if (event.metrics.percentChange !== undefined) {
      const sign = event.metrics.percentChange > 0 ? '+' : '';
      metricParts.push(`${event.metrics.ticker ? `${event.metrics.ticker} ` : ''}${sign}${event.metrics.percentChange}%`);
    }
    if (event.metrics.tsunami) {
      metricParts.push('Tsunami Warning');
    }

    const blocks: Array<Record<string, unknown>> = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: `${event.severity.toUpperCase()} | ${event.title}`.slice(0, 148),
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `${mention}${event.summary}`,
        },
      },
      {
        type: 'context',
        elements: [
          { type: 'mrkdwn', text: `*Rule:* ${rule.name}` },
          { type: 'mrkdwn', text: `*Region:* ${event.region}` },
          ...(metricParts.length > 0
            ? [{ type: 'mrkdwn', text: `*Metric:* ${metricParts.join(' · ')}` }]
            : []),
        ],
      },
    ];

    if (event.url) {
      blocks.push({
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Inspect Source Event' },
            url: event.url,
          },
        ],
      });
    }

    return {
      format: 'slack_blocks',
      previewText: `${event.severity.toUpperCase()}: ${event.title}`,
      payload: {
        channel: channelName,
        username: 'WorldPulse Alerts',
        blocks,
      },
    };
  }

  async send(
    event: WorldEvent,
    rule: AlertRule,
    config: Record<string, unknown>,
  ): Promise<SendResult> {
    const rendered = this.renderPreview(event, rule, config);

    if (config.simulateFailure === true) {
      return {
        success: false,
        mode: 'sandbox',
        rendered,
        error: 'Simulated Slack HTTP 429: Rate limited by Slack workspace.',
      };
    }

    const mode = config.deliveryMode === 'live' ? 'live' : 'sandbox';
    if (mode === 'sandbox') {
      return { success: true, mode: 'sandbox', rendered };
    }

    const webhookUrl = String(config.webhookUrl ?? '');
    const check = validateSafeWebhookUrl(webhookUrl, { allowedHosts: ['hooks.slack.com'] });
    if (!check.valid) {
      return { success: false, mode: 'live', rendered, error: check.error };
    }

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: rendered.previewText,
          blocks: rendered.payload.blocks,
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        return {
          success: false,
          mode: 'live',
          rendered,
          error: `Slack webhook returned HTTP ${res.status}: ${body.slice(0, 120)}`,
        };
      }

      return { success: true, mode: 'live', rendered };
    } catch (err) {
      return {
        success: false,
        mode: 'live',
        rendered,
        error: err instanceof Error ? err.message : 'Unknown Slack network error',
      };
    }
  }
}
