import { Controller, Headers, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { SplitsService } from './splits.service';

@ApiTags('Webhooks')
@Controller('webhooks/payments')
export class PaymentWebhookController {
  constructor(private readonly splitsService: SplitsService) {}

  @Post()
  @ApiOperation({ summary: 'Receive and reconcile Paystack pay-in and transfer webhooks' })
  handlePaystackWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-paystack-signature') signature?: string,
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body);
    return this.splitsService.handlePaymentWebhook(rawBody, signature);
  }
}