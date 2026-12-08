import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, CreateUserChannelDto, UpdateUserChannelDto } from '@world-alert/shared';
import { CurrentUser, OptionalAuthGuard } from '../auth/auth.guard';
import { ChannelRegistryService } from './channel-registry.service';
import { ChannelsService } from './channels.service';

@ApiTags('Channels')
@UseGuards(OptionalAuthGuard)
@Controller('channels')
export class ChannelsController {
  constructor(
    private readonly registry: ChannelRegistryService,
    private readonly channelsService: ChannelsService,
  ) {}

  @Get('types')
  @ApiOperation({ summary: 'List registered channel types, form schemas, and global kill-switch status' })
  listChannelTypes() {
    return this.registry.listChannelTypes();
  }

  @Get()
  @ApiOperation({ summary: 'List user-configured notification channels with health metrics' })
  listChannels(@CurrentUser() user: AuthUser) {
    return this.channelsService.listChannels(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create and validate a notification channel' })
  createChannel(@CurrentUser() user: AuthUser, @Body() dto: CreateUserChannelDto) {
    return this.channelsService.createChannel(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a notification channel' })
  updateChannel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserChannelDto,
  ) {
    return this.channelsService.updateChannel(id, dto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a notification channel' })
  deleteChannel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.channelsService.deleteChannel(id, user);
  }

  @Post(':id/test')
  @ApiOperation({ summary: 'Send a verification test notification through this channel' })
  testChannel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.channelsService.sendTestNotification(id, user);
  }
}
