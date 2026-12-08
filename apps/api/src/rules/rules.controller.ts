import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  CreateAlertRuleDto,
  RulePreviewRequestDto,
  UpdateAlertRuleDto,
} from '@world-alert/shared';
import { RulesService } from './rules.service';

@ApiTags('Alert Rules')
@Controller('rules')
export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  @Get()
  @ApiOperation({ summary: 'List alert rules for the current user' })
  listRules() {
    return this.rulesService.listRules();
  }

  @Post('preview')
  @ApiOperation({ summary: 'Dry-run a rule configuration against recent world events' })
  previewRule(@Body() dto: RulePreviewRequestDto) {
    return this.rulesService.previewRule(dto);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new alert rule' })
  createRule(@Body() dto: CreateAlertRuleDto) {
    return this.rulesService.createRule(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update or toggle an existing alert rule' })
  updateRule(@Param('id') id: string, @Body() dto: UpdateAlertRuleDto) {
    return this.rulesService.updateRule(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an alert rule' })
  deleteRule(@Param('id') id: string) {
    return this.rulesService.deleteRule(id);
  }
}
