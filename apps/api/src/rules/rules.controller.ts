import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AuthUser,
  CreateAlertRuleDto,
  RulePreviewRequestDto,
  UpdateAlertRuleDto,
} from '@world-alert/shared';
import { CurrentUser, OptionalAuthGuard } from '../auth/auth.guard';
import { RulesService } from './rules.service';

@ApiTags('Alert Rules')
@UseGuards(OptionalAuthGuard)
@Controller('rules')
export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  @Get()
  @ApiOperation({ summary: 'List alert rules for the authenticated user' })
  listRules(@CurrentUser() user: AuthUser) {
    return this.rulesService.listRules(user.id);
  }

  @Post('preview')
  @ApiOperation({ summary: 'Dry-run a rule configuration against recent world events' })
  previewRule(@Body() dto: RulePreviewRequestDto) {
    return this.rulesService.previewRule(dto);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new alert rule for the authenticated user' })
  createRule(@CurrentUser() user: AuthUser, @Body() dto: CreateAlertRuleDto) {
    return this.rulesService.createRule(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update or toggle an existing alert rule' })
  updateRule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAlertRuleDto,
  ) {
    return this.rulesService.updateRule(id, dto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an alert rule' })
  deleteRule(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.rulesService.deleteRule(id, user);
  }
}
