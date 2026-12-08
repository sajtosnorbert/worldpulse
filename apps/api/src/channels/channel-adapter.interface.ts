import {
  AlertRule,
  ChannelTypeDescriptor,
  RenderedNotification,
  SendResult,
  ValidationResult,
  WorldEvent,
} from '../common/types/domain.types';

export const CHANNEL_ADAPTERS = Symbol('CHANNEL_ADAPTERS');

export interface NotificationChannelAdapter {
  readonly descriptor: ChannelTypeDescriptor;
  validateConfig(config: Record<string, unknown>): ValidationResult;
  renderPreview(
    event: WorldEvent,
    rule: AlertRule,
    config: Record<string, unknown>,
  ): RenderedNotification;
  send(
    event: WorldEvent,
    rule: AlertRule,
    config: Record<string, unknown>,
  ): Promise<SendResult>;
}
