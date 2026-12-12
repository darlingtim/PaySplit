import { Module } from '@nestjs/common';
import { KycModule } from '../kyc/kyc.module';
import { SplitRulesController } from './split-rules.controller';
import { SplitRulesService } from './split-rules.service';

@Module({
  imports: [KycModule],
  controllers: [SplitRulesController],
  providers: [SplitRulesService],
  exports: [SplitRulesService],
})
export class SplitRulesModule {}
