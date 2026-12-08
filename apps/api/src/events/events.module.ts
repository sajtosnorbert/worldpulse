import { Module } from '@nestjs/common';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { BbcNewsSourceService } from './bbc-news-source.service';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { MarketsSourceService } from './markets-source.service';
import { RealtimeService } from './realtime.service';
import { UsgsSourceService } from './usgs-source.service';

@Module({
  imports: [DeliveriesModule],
  controllers: [EventsController],
  providers: [
    UsgsSourceService,
    BbcNewsSourceService,
    MarketsSourceService,
    RealtimeService,
    EventsService,
  ],
  exports: [
    EventsService,
    UsgsSourceService,
    BbcNewsSourceService,
    MarketsSourceService,
    RealtimeService,
  ],
})
export class EventsModule {}
