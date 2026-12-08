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

/**
 * 3rd built-in channel proving that new channels plug into both the backend
 * ChannelRegistry and the Angular schema-driven configurator without core changes.
 */
@Injectable()
export class WebhookChannelAdapter implements NotificationChannelAdapter {
  readonly descriptor: ChannelTypeDescriptor = {
    type: 'webhook',
    displayName: 'Generic Webhook',
    description: 'Deliver signed JSON alert payloads to PagerDuty, Teams, Zapier, or custom endpoints.',
    icon: 'webhook',
    supportsLiveMode: true,
    configSchema: [
      {
        key: 'endpointUrl',
        label: 'HTTPS Endpoint URL',
        type: 'url',
        required: true,
        placeholder: 'https://api.yourservice.com/webhooks/alerts',
        helpText: 'Public HTTPS URL only (localhost & private IP ranges blocked).',
      },
      {
        key: 'signingSecret',
        label: 'Shared Signing Secret (Header X-Alert-Secret)',
        type: 'text',
        required: false,
        placeholder: 'whsec_...',
      },
      {
        key: 'deliveryMode',
        label: 'Delivery Mode',
        type: 'select',
        required: true,
        defaultValue: 'sandbox',
        options: [
          { label: 'Sandbox Capture (JSON Preview)', value: 'sandbox' },
          { label: 'Live HTTP POST', value: 'live' },
        ],
      },
      {
        key: 'simulateFailure',
        label: 'Simulate 504 Timeout (Testing)',
        type: 'boolean',
        required: false,
        defaultValue: false,
      },
    ],
  };

  validateConfig(config: Record<string, unknown>): ValidationResult {
    const errors: Record<string, string> = {};
    const endpointUrl = typeof config.endpointUrl === 'string' ? config.endpointUrl.trim() : '';
    const urlCheck = validateSafeWebhookUrl(endpointUrl);
    if (!urlCheck.valid) {
      errors.endpointUrl = urlCheck.error || 'Invalid HTTPS webhook URL.';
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
    const endpointUrl = String(config.endpointUrl ?? '');
    return {
      format: 'webhook_json',
      previewText: `POST ${endpointUrl}`,
      payload: {
        endpointUrl,
        headers: {
          'Content-Type': 'application/json',
          ...(config.signingSecret ? { 'X-Alert-Secret': '••••••••' } : {}),
        },
        body: {
          schemaVersion: '1.0',
          dispatchedAt: new Date().toISOString(),
          rule: { id: rule.id, name: rule.name },
          event: {
            id: event.id,
            source: event.source,
            category: event.category,
            severity: event.severity,
            title: event.title,
            summary: event.summary,
            region: event.region,
            metrics: event.metrics,
            occurredAt: event.occurredAt,
            url: event.url,
          },
        },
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
        error: 'Simulated HTTP 504: Gateway Timeout from webhook endpoint.',
      };
    }

    const mode = config.deliveryMode === 'live' ? 'live' : 'sandbox';
    if (mode === 'sandbox') {
      return { success: true, mode: 'sandbox', rendered };
    }

    const endpointUrl = String(config.endpointUrl ?? '');
    const check = validateSafeWebhookUrl(endpointUrl);
    if (!check.valid) {
      return { success: false, mode: 'live', rendered, error: check.error };
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (typeof config.signingSecret === 'string' && config.signingSecret.trim()) {
        headers['X-Alert-Secret'] = config.signingSecret.trim();
      }
      const res = await fetch(endpointUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(rendered.payload.body),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        return {
          success: false,
          mode: 'live',
          rendered,
          error: `Webhook endpoint returned HTTP ${res.status}`,
        };
      }
      return { success: true, mode: 'live', rendered };
    } catch (err) {
      return {
        success: false,
        mode: 'live',
        rendered,
        error: err instanceof Error ? err.message : 'Unknown webhook network error',
      };
    }
  }
}
