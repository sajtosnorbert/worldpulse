import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  isEventCategory,
  isEventSeverity,
  isLiveSourceKey,
  type SimulateEventDto,
  type UpdateAutoPollDto,
} from '@world-alert/shared';
import { DemoRoleGuard } from '../common/guards/demo-role.guard';
import { AdminService } from './admin.service';

@ApiTags('Admin Operations')
@ApiHeader({
  name: 'Authorization',
  description: 'Bearer session token for an Admin user (or x-demo-role: admin for Swagger)',
  required: false,
})
@UseGuards(DemoRoleGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Operational KPIs, global channel kill-switches, auto-poll status, and recent source runs' })
  getOverview() {
    return this.adminService.getOverview();
  }

  @Patch('channels/:type/toggle')
  @ApiOperation({ summary: 'Toggle global kill switch for a channel type' })
  toggleChannel(
    @Param('type') type: string,
    @Body() body: { globallyEnabled: boolean },
  ) {
    if (typeof body?.globallyEnabled !== 'boolean') {
      throw new BadRequestException('Body must include boolean "globallyEnabled".');
    }
    return this.adminService.toggleGlobalChannel(type, body.globallyEnabled);
  }

  @Post('sources/usgs/poll')
  @ApiOperation({ summary: 'Poll the live keyless USGS Earthquake GeoJSON feed now' })
  pollUsgs() {
    return this.adminService.pollUsgs();
  }

  @Post('sources/poll-all')
  @ApiOperation({ summary: 'Poll all keyless live world event feeds (USGS, BBC World RSS, CoinGecko/Binance Markets)' })
  pollAllSources() {
    return this.adminService.pollAllSources();
  }

  @Post('sources/:source/poll')
  @ApiOperation({ summary: 'Poll a specific live source feed (usgs_earthquake | bbc_world_news | coingecko_markets)' })
  pollSource(@Param('source') source: string) {
    if (!isLiveSourceKey(source)) {
      throw new BadRequestException(
        `Invalid source "${source}". Must be usgs_earthquake, bbc_world_news, or coingecko_markets.`,
      );
    }
    return this.adminService.pollSource(source);
  }

  @Patch('sources/auto-poll')
  @ApiOperation({ summary: 'Enable, pause, or adjust the scheduled background polling interval' })
  updateAutoPoll(@Body() dto: UpdateAutoPollDto) {
    if (typeof dto?.enabled !== 'boolean') {
      throw new BadRequestException('Body must include boolean "enabled".');
    }
    return this.adminService.updateAutoPoll(dto);
  }

  @Post('events/simulate')
  @ApiOperation({ summary: 'Inject a simulated world event through matching and delivery' })
  simulateEvent(@Body() dto: SimulateEventDto) {
    if (!dto?.title?.trim() || !dto?.summary?.trim()) {
      throw new BadRequestException('Simulated event requires "title" and "summary".');
    }
    if (!isEventCategory(dto.category)) {
      throw new BadRequestException(
        `Invalid category "${String(dto.category)}". Must be natural_disaster, market_movement, or breaking_news.`,
      );
    }
    if (!isEventSeverity(dto.severity)) {
      throw new BadRequestException(
        `Invalid severity "${String(dto.severity)}". Must be low, medium, high, or critical.`,
      );
    }
    return this.adminService.simulateEvent(dto);
  }

  @Get('deliveries')
  @ApiOperation({ summary: 'Global filterable Delivery Audit Log' })
  listDeliveries(
    @Query('status') status?: string,
    @Query('channelType') channelType?: string,
  ) {
    return this.adminService.listDeliveries(status, channelType);
  }

  @Post('deliveries/retry-all')
  @ApiOperation({ summary: 'Bulk retry all currently failed deliveries across globally enabled channels' })
  retryAllFailed() {
    return this.adminService.retryAllFailed();
  }

  @Post('deliveries/:id/retry')
  @ApiOperation({ summary: 'Retry a failed or suppressed delivery' })
  retryDelivery(@Param('id') id: string) {
    return this.adminService.retryDelivery(id);
  }

  @Get('rules')
  @ApiOperation({ summary: 'Inventory of all alert rules across all users' })
  listAllRules() {
    return this.adminService.listAllRules();
  }

  @Patch('rules/:id/toggle')
  @ApiOperation({ summary: 'Pause or resume any user alert rule as an Ops Admin' })
  toggleRuleAsAdmin(
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
  ) {
    if (typeof body?.isActive !== 'boolean') {
      throw new BadRequestException('Body must include boolean "isActive".');
    }
    return this.adminService.toggleRuleAsAdmin(id, body.isActive);
  }
}
