import { Module } from '@nestjs/common';
import { ChannelsModule } from '../channels/channels.module';
import { RulesModule } from '../rules/rules.module';
import { DeliveriesController } from './deliveries.controller';
import { DeliveriesService } from './deliveries.service';

@Module({
  imports: [ChannelsModule, RulesModule],
  controllers: [DeliveriesController],
  providers: [DeliveriesService],
  exports: [DeliveriesService],
})
export class DeliveriesModule {}
