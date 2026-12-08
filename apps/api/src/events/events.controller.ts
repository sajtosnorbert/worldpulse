import { Controller, Get, MessageEvent, Query, Sse } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { EventsService } from './events.service';
import { RealtimeService } from './realtime.service';
import { SIMULATOR_PRESETS } from './simulator.presets';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly realtime: RealtimeService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Browse recent ingested and simulated world events' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'severity', required: false })
  listEvents(
    @Query('category') category?: string,
    @Query('severity') severity?: string,
  ) {
    return this.eventsService.listEvents({ category, severity });
  }

  @Get('presets')
  @ApiOperation({ summary: 'List curated event presets for the Admin Event Simulator' })
  listPresets() {
    return SIMULATOR_PRESETS;
  }

  @Sse('stream')
  @ApiOperation({ summary: 'Server-Sent Events stream notifying clients of live pipeline updates' })
  stream(): Observable<MessageEvent> {
    return this.realtime.stream();
  }
}
