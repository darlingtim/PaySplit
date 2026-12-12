import { Module } from '@nestjs/common';
import { KycModule } from '../kyc/kyc.module';
import { LedgerModule } from '../ledger/ledger.module';
import { PaymentsModule } from '../payments/payments.module';
import { SalaryAccountController } from './salary-account.controller';
import { SalaryAccountService } from './salary-account.service';

@Module({
  imports: [PaymentsModule, LedgerModule, KycModule],
  controllers: [SalaryAccountController],
  providers: [SalaryAccountService],
  exports: [SalaryAccountService],
})
export class SalaryAccountModule {}