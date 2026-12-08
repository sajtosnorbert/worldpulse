import { Module } from '@nestjs/common';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { UsgsSourceService } from './usgs-source.service';

@Module({
  imports: [DeliveriesModule],
  controllers: [EventsController],
  providers: [UsgsSourceService, EventsService],
  exports: [EventsService, UsgsSourceService],
})
export class EventsModule {}
