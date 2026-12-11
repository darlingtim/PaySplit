import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SubmitLivenessDto, VerifyCodeDto, VerifyIdentityDto } from './dto/kyc.dto';
import { KycRegionRouter } from './kyc-region.router';

@Injectable()
export class KycService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly regionRouter: KycRegionRouter,
  ) {}

  private maskIdentifier(raw: string): string {
    if (raw.length <= 4) return '****';
    return `${'*'.repeat(raw.length - 4)}${raw.slice(-4)}`;
  }

  async getStatus(userId: string) {
    const record = await this.prisma.db.orm.public.KycRecord.where({ userId }).first();
    if (!record) {
      return {
        status: 'NOT_STARTED',
        livenessStatus: 'NOT_STARTED',
        nextStep: 'VERIFY_IDENTITY',
        maskedIdentifier: null,
        method: null,
      };
    }

    return {
      country: record.country,
      provider: record.provider,
      method: record.method,
      maskedIdentifier: record.maskedIdentifier,
      status: record.status,
      livenessStatus: record.livenessStatus,
      nextStep: record.nextStep,
      rejectionReason: record.rejectionReason,
      verifiedAt: record.verifiedAt,
    };
  }

  async verifyIdentity(userId: string, dto: VerifyIdentityDto, ipAddress?: string) {
    const user = await this.prisma.db.orm.public.User.where({ id: userId }).first();
    if (!user) throw new NotFoundException('User not found.');
    if (!user.country || !user.phoneNumber) {
      throw new BadRequestException('Please complete your profile (country and phone number) first.');
    }

    const provider = this.regionRouter.resolveProvider(user.country);
    const result = await provider.startKyc({
      userId,
      country: user.country,
      method: dto.method,
      identifier: dto.identifier,
      firstName: user.firstName,
      lastName: user.lastName,
    });

    const masked = this.maskIdentifier(dto.identifier);
    const existing = await this.prisma.db.orm.public.KycRecord.where({ userId }).first();

    await this.prisma.db.transaction(async (tx) => {
      if (existing) {
        await tx.orm.public.KycRecord.where({ id: existing.id }).update({
          country: user.country!,
          provider: result.provider,
          method: dto.method,
          maskedIdentifier: masked,
          providerReference: result.providerReference,
          status: result.status,
          livenessStatus: result.livenessStatus,
          nextStep: result.nextStep,
          rejectionReason: result.rejectionReason ?? null,
        });
      } else {
        await tx.orm.public.KycRecord.create({
          userId,
          country: user.country!,
          provider: result.provider,
          method: dto.method,
          maskedIdentifier: masked,
          providerReference: result.providerReference,
          status: result.status,
          livenessStatus: result.livenessStatus,
          nextStep: result.nextStep,
          rejectionReason: result.rejectionReason ?? null,
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: userId,
        action: 'KYC_IDENTITY_SUBMITTED',
        resource: `KycRecord:${userId}`,
        ipAddress: ipAddress ?? null,
      });
    });

    return {
      status: result.status,
      livenessStatus: result.livenessStatus,
      nextStep: result.nextStep,
      maskedIdentifier: masked,
    };
  }

  async verifyCode(userId: string, dto: VerifyCodeDto) {
    const record = await this.prisma.db.orm.public.KycRecord.where({ userId }).first();
    if (!record || !record.providerReference) {
      throw new BadRequestException('Start identity verification before submitting a code.');
    }

    const provider = this.regionRouter.resolveProvider(record.country);
    if (!provider.verifyCode) {
      throw new BadRequestException('Verification code step is not required for your current KYC provider.');
    }

    const result = await provider.verifyCode(record.providerReference, dto.code);
    await this.prisma.db.orm.public.KycRecord.where({ id: record.id }).update({
      status: result.status,
      livenessStatus: result.livenessStatus,
      nextStep: result.nextStep,
    });

    return result;
  }

  async submitLiveness(userId: string, dto: SubmitLivenessDto, ipAddress?: string) {
    const record = await this.prisma.db.orm.public.KycRecord.where({ userId }).first();
    if (!record || !record.providerReference) {
      throw new BadRequestException('Complete identity verification before starting liveness.');
    }

    const provider = this.regionRouter.resolveProvider(record.country);
    const result = await provider.submitLiveness(record.providerReference, dto.selfieImage);

    // Enforce rule: overall status can only be APPROVED if liveness PASSED
    const finalStatus =
      result.status === 'APPROVED' && result.livenessStatus === 'PASSED'
        ? 'APPROVED'
        : result.status === 'APPROVED'
          ? 'PENDING_REVIEW'
          : result.status;

    await this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.KycRecord.where({ id: record.id }).update({
        status: finalStatus,
        livenessStatus: result.livenessStatus,
        nextStep: result.nextStep,
        verifiedAt: finalStatus === 'APPROVED' ? new Date() : null,
      });

      await tx.orm.public.Notification.create({
        userId,
        type: 'KYC_UPDATE',
        title: finalStatus === 'APPROVED' ? 'Identity Verified' : 'Liveness Under Review',
        body:
          finalStatus === 'APPROVED'
            ? 'Your identity and liveness checks passed. Financial features are now unlocked.'
            : 'Your liveness check is pending provider review.',
      });

      await tx.orm.public.AuditLog.create({
        actorId: userId,
        action: 'KYC_LIVENESS_SUBMITTED',
        resource: `KycRecord:${record.id}`,
        ipAddress: ipAddress ?? null,
      });
    });

    return {
      status: finalStatus,
      livenessStatus: result.livenessStatus,
      nextStep: result.nextStep,
    };
  }
}