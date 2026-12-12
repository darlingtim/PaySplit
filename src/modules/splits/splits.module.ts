import { Module } from '@nestjs/common';
import { KycModule } from '../kyc/kyc.module';
import { LedgerModule } from '../ledger/ledger.module';
import { PaymentsModule } from '../payments/payments.module';
import { PaymentWebhookController } from './payment-webhook.controller';
import { SplitsController } from './splits.controller';
import { SplitsService } from './splits.service';

@Module({
  imports: [LedgerModule, PaymentsModule, KycModule],
  controllers: [SplitsController, PaymentWebhookController],
  providers: [SplitsService],
  exports: [SplitsService],
})
export class SplitsModule {}
