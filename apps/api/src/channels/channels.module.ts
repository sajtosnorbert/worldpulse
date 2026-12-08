import { Module } from '@nestjs/common';
import { EmailChannelAdapter } from './adapters/email.adapter';
import { SlackChannelAdapter } from './adapters/slack.adapter';
import { WebhookChannelAdapter } from './adapters/webhook.adapter';
import { CHANNEL_ADAPTERS } from './channel-adapter.interface';
import { ChannelRegistryService } from './channel-registry.service';
import { ChannelsController } from './channels.controller';
import { ChannelsService } from './channels.service';

@Module({
  controllers: [ChannelsController],
  providers: [
    EmailChannelAdapter,
    SlackChannelAdapter,
    WebhookChannelAdapter,
    {
      provide: CHANNEL_ADAPTERS,
      useFactory: (
        email: EmailChannelAdapter,
        slack: SlackChannelAdapter,
        webhook: WebhookChannelAdapter,
      ) => [email, slack, webhook],
      inject: [EmailChannelAdapter, SlackChannelAdapter, WebhookChannelAdapter],
    },
    ChannelRegistryService,
    ChannelsService,
  ],
  exports: [ChannelRegistryService, ChannelsService],
})
export class ChannelsModule {}
