import { BadGatewayException, BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { EnvConfig } from '../../../common/config/env.schema';
import {
  KycProviderResult,
  StartKycInput,
  VerificationProvider,
} from '../ports/verification-provider.interface';

@Injectable()
export class NigeriaDojahAdapter implements VerificationProvider {
  readonly providerName = 'DOJAH_NG';
  private readonly baseUrl: string;
  private readonly appId: string;
  private readonly apiKey: string;
  private readonly webhookSecret?: string;

  constructor(configService: ConfigService<EnvConfig, true>) {
    this.baseUrl = configService.get('DOJAH_BASE_URL', { infer: true });
    this.appId = configService.get('DOJAH_APP_ID', { infer: true });
    this.apiKey = configService.get('DOJAH_API_KEY', { infer: true });
    this.webhookSecret = configService.get('DOJAH_WEBHOOK_SECRET', { infer: true });
  }

  private get headers(): Record<string, string> {
    return {
      AppId: this.appId,
      Authorization: this.apiKey,
      'Content-Type': 'application/json',
    };
  }

  async startKyc(input: StartKycInput): Promise<KycProviderResult> {
    if (input.method !== 'BVN' && input.method !== 'NIN') {
      throw new BadRequestException('Nigeria KYC requires either BVN or NIN.');
    }

    const endpoint =
      input.method === 'BVN'
        ? `${this.baseUrl}/api/v1/kyc/bvn/full?bvn=${encodeURIComponent(input.identifier)}`
        : `${this.baseUrl}/api/v1/kyc/nin?nin=${encodeURIComponent(input.identifier)}`;

    const res = await fetch(endpoint, { method: 'GET', headers: this.headers });
    if (!res.ok) {
      throw new BadGatewayException('KYC provider verification failed. Please retry shortly.');
    }

    const data = (await res.json()) as { entity?: Record<string, unknown> };
    const reference = `dojah_${input.method.toLowerCase()}_${crypto.randomUUID()}`;

    if (!data.entity) {
      return {
        provider: this.providerName,
        providerReference: reference,
        status: 'ACTION_REQUIRED',
        livenessStatus: 'NOT_STARTED',
        nextStep: 'RECHECK_IDENTITY_DETAILS',
      };
    }

    // Identity passed; overall KYC stays IN_PROGRESS until liveness passes
    return {
      provider: this.providerName,
      providerReference: reference,
      status: 'IN_PROGRESS',
      livenessStatus: 'NOT_STARTED',
      nextStep: 'COMPLETE_LIVENESS',
    };
  }

  async submitLiveness(
    providerReference: string,
    selfieImage: string,
  ): Promise<KycProviderResult> {
    const res = await fetch(`${this.baseUrl}/api/v1/kyc/photoid/verify`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({ selfie_image: selfieImage }),
    });

    if (!res.ok) {
      throw new BadGatewayException('Liveness provider is temporarily unavailable.');
    }

    const data = (await res.json()) as {
      entity?: { selfie?: { match?: boolean; confidence_value?: number } };
    };

    const matched = data.entity?.selfie?.match === true;

    return {
      provider: this.providerName,
      providerReference,
      status: matched ? 'APPROVED' : 'PENDING_REVIEW',
      livenessStatus: matched ? 'PASSED' : 'PENDING_REVIEW',
      nextStep: matched ? 'COMPLETE' : 'AWAIT_LIVENESS_REVIEW',
    };
  }

  async getStatus(providerReference: string): Promise<KycProviderResult> {
    return {
      provider: this.providerName,
      providerReference,
      status: 'PENDING_REVIEW',
      livenessStatus: 'PENDING_REVIEW',
      nextStep: 'AWAIT_PROVIDER_RESULT',
    };
  }

  async handleWebhook(rawBody: string, signature?: string): Promise<KycProviderResult> {
    if (this.webhookSecret && signature) {
      const expected = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(rawBody)
        .digest('hex');

      if (expected !== signature) {
        throw new BadRequestException('Invalid KYC webhook signature.');
      }
    }

    const payload = JSON.parse(rawBody) as {
      reference?: string;
      verification_status?: string;
      liveness_passed?: boolean;
      reason?: string;
    };

    const rawStatus = (payload.verification_status ?? '').toUpperCase();
    const livenessPassed = payload.liveness_passed === true;

    if (rawStatus === 'APPROVED' && livenessPassed) {
      return {
        provider: this.providerName,
        providerReference: payload.reference ?? '',
        status: 'APPROVED',
        livenessStatus: 'PASSED',
        nextStep: 'COMPLETE',
      };
    }

    if (rawStatus === 'REJECTED') {
      return {
        provider: this.providerName,
        providerReference: payload.reference ?? '',
        status: 'REJECTED',
        livenessStatus: 'FAILED',
        nextStep: 'RETRY_KYC',
        rejectionReason: payload.reason ?? 'Identity verification rejected by provider.',
      };
    }

    return {
      provider: this.providerName,
      providerReference: payload.reference ?? '',
      status: 'PENDING_REVIEW',
      livenessStatus: livenessPassed ? 'PASSED' : 'PENDING_REVIEW',
      nextStep: 'AWAIT_PROVIDER_RESULT',
    };
  }
}