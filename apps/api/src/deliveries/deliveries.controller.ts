import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { DeliveriesService } from './deliveries.service';

@ApiTags('Deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveriesService: DeliveriesService) {}

  @Get()
  @ApiOperation({ summary: 'List user notification inbox with rendered Email/Slack/Webhook previews' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'channelType', required: false })
  listUserInbox(
    @Query('status') status?: string,
    @Query('channelType') channelType?: string,
  ) {
    return this.deliveriesService.listUserInbox(status, channelType);
  }
}
