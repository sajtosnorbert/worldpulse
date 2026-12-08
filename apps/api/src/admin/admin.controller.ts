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
import { DemoRoleGuard } from '../common/guards/demo-role.guard';
import { SimulateEventDto } from '../events/events.service';
import { AdminService } from './admin.service';

@ApiTags('Admin Operations')
@ApiHeader({
  name: 'x-demo-role',
  description: 'Demo role guard header — set to "admin"',
  required: true,
})
@UseGuards(DemoRoleGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Operational KPIs, global channel kill-switches, and recent source runs' })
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

  @Post('events/simulate')
  @ApiOperation({ summary: 'Inject a simulated world event through matching and delivery' })
  simulateEvent(@Body() dto: SimulateEventDto) {
    const validCategories = new Set(['natural_disaster', 'market_movement', 'breaking_news']);
    const validSeverities = new Set(['low', 'medium', 'high', 'critical']);
    if (!dto?.title?.trim() || !dto?.summary?.trim()) {
      throw new BadRequestException('Simulated event requires "title" and "summary".');
    }
    if (!validCategories.has(dto.category)) {
      throw new BadRequestException(
        `Invalid category "${String(dto.category)}". Must be natural_disaster, market_movement, or breaking_news.`,
      );
    }
    if (!validSeverities.has(dto.severity)) {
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

  @Post('deliveries/:id/retry')
  @ApiOperation({ summary: 'Retry a failed or suppressed delivery' })
  retryDelivery(@Param('id') id: string) {
    return this.adminService.retryDelivery(id);
  }

  @Get('rules')
  @ApiOperation({ summary: 'Read-only inventory of all alert rules across users' })
  listAllRules() {
    return this.adminService.listAllRules();
  }
}
