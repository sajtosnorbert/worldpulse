import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CreateUserChannelDto, UpdateUserChannelDto } from '@world-alert/shared';
import { ChannelRegistryService } from './channel-registry.service';
import { ChannelsService } from './channels.service';

@ApiTags('Channels')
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
  @ApiOperation({ summary: 'List user-configured notification channels' })
  listChannels() {
    return this.channelsService.listChannels();
  }

  @Post()
  @ApiOperation({ summary: 'Create and validate a notification channel' })
  createChannel(@Body() dto: CreateUserChannelDto) {
    return this.channelsService.createChannel(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a notification channel' })
  updateChannel(@Param('id') id: string, @Body() dto: UpdateUserChannelDto) {
    return this.channelsService.updateChannel(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a notification channel' })
  deleteChannel(@Param('id') id: string) {
    return this.channelsService.deleteChannel(id);
  }

  @Post(':id/test')
  @ApiOperation({ summary: 'Send a verification test notification through this channel' })
  testChannel(@Param('id') id: string) {
    return this.channelsService.sendTestNotification(id);
  }
}
