import { Module } from '@nestjs/common';
import { PaystackAdapter } from './adapters/paystack.adapter';
import { PAYMENT_PROVIDER } from './ports/payment-provider.interface';

@Module({
  providers: [
    PaystackAdapter,
    {
      provide: PAYMENT_PROVIDER,
      useExisting: PaystackAdapter,
    },
  ],
  exports: [PAYMENT_PROVIDER],
})
export class PaymentsModule {}