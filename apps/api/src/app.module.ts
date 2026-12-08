import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { ChannelsModule } from './channels/channels.module';
import { DatabaseModule } from './database/database.module';
import { DeliveriesModule } from './deliveries/deliveries.module';
import { EventsModule } from './events/events.module';
import { RulesModule } from './rules/rules.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    ChannelsModule,
    RulesModule,
    DeliveriesModule,
    EventsModule,
    AdminModule,
  ],
})
export class AppModule {}
