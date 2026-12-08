import { Module } from '@nestjs/common';
import { ChannelsModule } from '../channels/channels.module';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { EventsModule } from '../events/events.module';
import { RulesModule } from '../rules/rules.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [ChannelsModule, DeliveriesModule, EventsModule, RulesModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
