import { Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '@world-alert/shared';
import { CurrentUser, OptionalAuthGuard } from '../auth/auth.guard';
import { DeliveriesService } from './deliveries.service';

@ApiTags('Deliveries')
@UseGuards(OptionalAuthGuard)
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveriesService: DeliveriesService) {}

  @Get()
  @ApiOperation({ summary: 'List user notification inbox with rendered Email/Slack/Webhook previews' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'channelType', required: false })
  listUserInbox(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
    @Query('channelType') channelType?: string,
  ) {
    return this.deliveriesService.listUserInbox(user.id, status, channelType);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification delivery as read in the user inbox' })
  markRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.deliveriesService.markRead(id, user.id);
  }

  @Post('mark-all-read')
  @ApiOperation({ summary: 'Mark all unread notifications in the user inbox as read' })
  markAllRead(@CurrentUser() user: AuthUser) {
    return this.deliveriesService.markAllRead(user.id);
  }
}
