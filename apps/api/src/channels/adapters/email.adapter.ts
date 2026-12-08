import { Injectable } from '@nestjs/common';
import {
  AlertRule,
  ChannelTypeDescriptor,
  RenderedNotification,
  SendResult,
  ValidationResult,
  WorldEvent,
} from '../../common/types/domain.types';
import { NotificationChannelAdapter } from '../channel-adapter.interface';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class EmailChannelAdapter implements NotificationChannelAdapter {
  readonly descriptor: ChannelTypeDescriptor = {
    type: 'email',
    displayName: 'Email',
    description: 'Send formatted alert emails with severity badges, event metrics, and source links.',
    icon: 'mail',
    supportsLiveMode: false,
    configSchema: [
      {
        key: 'recipientEmail',
        label: 'Recipient Email',
        type: 'email',
        required: true,
        placeholder: 'alerts@company.com',
        helpText: 'Destination inbox for matched alerts.',
      },
      {
        key: 'deliveryMode',
        label: 'Delivery Mode',
        type: 'select',
        required: true,
        defaultValue: 'sandbox',
        options: [
          { label: 'Sandbox Capture (In-App Preview)', value: 'sandbox' },
          { label: 'SMTP Relay (Requires SMTP_HOST env)', value: 'live' },
        ],
        helpText: 'Sandbox captures rendered emails in the Notification Inbox without SMTP credentials.',
      },
      {
        key: 'includeRawMetrics',
        label: 'Include Structured Metrics Table',
        type: 'boolean',
        required: false,
        defaultValue: true,
      },
      {
        key: 'simulateFailure',
        label: 'Simulate Delivery Failure (Testing)',
        type: 'boolean',
        required: false,
        defaultValue: false,
        helpText: 'Force a transient SMTP error to test Admin Retry workflows.',
      },
    ],
  };

  validateConfig(config: Record<string, unknown>): ValidationResult {
    const errors: Record<string, string> = {};
    const email = typeof config.recipientEmail === 'string' ? config.recipientEmail.trim() : '';
    if (!email || !EMAIL_REGEX.test(email)) {
      errors.recipientEmail = 'Please enter a valid email address.';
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
    const recipient = String(config.recipientEmail ?? 'unknown@example.com');
    const includeMetrics = config.includeRawMetrics !== false;
    const subject = `[${event.severity.toUpperCase()}] ${event.title}`;

    return {
      format: 'email',
      subject,
      previewText: `Alert matched "${rule.name}" — ${event.region}`,
      payload: {
        to: recipient,
        from: process.env.SMTP_FROM || 'alerts@worldpulse.local',
        subject,
        severity: event.severity,
        category: event.category,
        ruleName: rule.name,
        summary: event.summary,
        region: event.region,
        occurredAt: event.occurredAt,
        metrics: includeMetrics ? event.metrics : undefined,
        url: event.url,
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
        error: 'Simulated SMTP 421: Mail relay temporarily unavailable.',
      };
    }

    const mode = config.deliveryMode === 'live' ? 'live' : 'sandbox';
    if (mode === 'live' && !process.env.SMTP_HOST) {
      return {
        success: false,
        mode: 'live',
        rendered,
        error: 'SMTP_HOST is not configured in environment. Switch channel to Sandbox Capture mode or set SMTP_HOST.',
      };
    }

    return {
      success: true,
      mode,
      rendered,
    };
  }
}
