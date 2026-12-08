import { Module } from '@nestjs/common';
import { RuleMatcherService } from './rule-matcher.service';
import { RulesController } from './rules.controller';
import { RulesService } from './rules.service';

@Module({
  controllers: [RulesController],
  providers: [RuleMatcherService, RulesService],
  exports: [RuleMatcherService, RulesService],
})
export class RulesModule {}
