import { Module } from '@nestjs/common';
import { NigeriaDojahAdapter } from './adapters/nigeria-dojah.adapter';
import { KycApprovedGuard } from './guards/kyc-approved.guard';
import { KycRegionRouter } from './kyc-region.router';
import { KycController } from './kyc.controller';
import { KycService } from './kyc.service';

@Module({
  controllers: [KycController],
  providers: [KycService, KycRegionRouter, NigeriaDojahAdapter, KycApprovedGuard],
  exports: [KycService, KycRegionRouter, KycApprovedGuard],
})
export class KycModule {}