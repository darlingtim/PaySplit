import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateNotificationPreferencesDto, UpdateProfileDto } from './dto/users.dto';
import { parsePhoneNumberFromString, isSupportedCountry, CountryCode } from 'libphonenumber-js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private validatePhoneForCountry(country: string, rawPhone: string): string {
  if (!isSupportedCountry(country)) {
    throw new BadRequestException(`Unsupported country code: ${country}`);
  }

  const normalized = rawPhone.replace(/[\s()-]/g, '');
  if (!normalized.startsWith('+')) {
    throw new BadRequestException(
      'Phone number must start with + and the country calling code (e.g. +2348012345678).',
    );
  }

  const parsed = parsePhoneNumberFromString(normalized, country as CountryCode);
  if (!parsed || !parsed.isValid() || parsed.country !== (country as CountryCode)) {
    throw new BadRequestException(
      `Invalid phone number for country ${country}.`,
    );
  }

  return parsed.number;
  }

  async getMe(userId: string) {
    const user = await this.prisma.db.orm.public.User.where({ id: userId }).first();
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const kyc = await this.prisma.db.orm.public.KycRecord.where({ userId }).first();
    const profileCompleted = Boolean(user.country && user.phoneNumber);
    const kycStatus = kyc?.status ?? 'NOT_STARTED';

    let nextStep = 'COMPLETE';
    if (!user.emailVerified) {
      nextStep = 'VERIFY_EMAIL';
    } else if (!profileCompleted) {
      nextStep = 'COMPLETE_PROFILE';
    } else if (kycStatus !== 'APPROVED') {
      nextStep = kyc?.nextStep ?? 'START_KYC';
    }

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      country: user.country,
      phoneNumber: user.phoneNumber,
      onboarding: {
        profileCompleted,
        kycStatus,
        livenessStatus: kyc?.livenessStatus ?? 'NOT_STARTED',
        isFinanciallyEligible: user.emailVerified && profileCompleted && kycStatus === 'APPROVED',
        nextStep,
      },
      createdAt: user.createdAt,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto, ipAddress?: string) {
    const country = dto.country.trim().toUpperCase();
    const formattedPhone = this.validatePhoneForCountry(country, dto.phoneNumber);

    const updated = await this.prisma.db.transaction(async (tx) => {
      const user = await tx.orm.public.User.where({ id: userId }).update({
        country,
        phoneNumber: formattedPhone,
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      await tx.orm.public.AuditLog.create({
        actorId: userId,
        action: 'PROFILE_UPDATED',
        resource: `User:${userId}`,
        ipAddress: ipAddress ?? null,
      });

      return user;
    });

    return {
      message: 'Profile updated successfully.',
      country: updated.country,
      phoneNumber: updated.phoneNumber,
    };
  }

  async getNotifications(userId: string) {
    const items = await this.prisma.db.orm.public.Notification.where({ userId }).all();
    return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const notification = await this.prisma.db.orm.public.Notification.where({
      id: notificationId,
      userId,
    }).first();

    if (!notification) {
      throw new NotFoundException('Notification not found.');
    }

    return this.prisma.db.orm.public.Notification.where({ id: notificationId }).update({
      isRead: true,
    });
  }

  async getNotificationPreferences(userId: string) {
    const existing = await this.prisma.db.orm.public.NotificationPreference.where({
      userId,
    }).first();

    if (existing) {
      return existing;
    }

    return this.prisma.db.orm.public.NotificationPreference.create({
      userId,
      emailSplitSummary: true,
      emailSalaryReceived: true,
      inAppUpdates: true,
    });
  }

  async updateNotificationPreferences(userId: string, dto: UpdateNotificationPreferencesDto) {
    const current = await this.getNotificationPreferences(userId);

    return this.prisma.db.orm.public.NotificationPreference.where({ id: current.id }).update({
      emailSplitSummary: dto.emailSplitSummary ?? current.emailSplitSummary,
      emailSalaryReceived: dto.emailSalaryReceived ?? current.emailSalaryReceived,
      inAppUpdates: dto.inAppUpdates ?? current.inAppUpdates,
    });
  }

  async exportUserData(userId: string) {
    const user = await this.prisma.db.orm.public.User.where({ id: userId }).first();
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const [kyc, preferences, notifications] = await Promise.all([
      this.prisma.db.orm.public.KycRecord.where({ userId }).first(),
      this.prisma.db.orm.public.NotificationPreference.where({ userId }).first(),
      this.prisma.db.orm.public.Notification.where({ userId }).all(),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      profile: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        country: user.country,
        phoneNumber: user.phoneNumber,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
      },
      kyc: kyc
        ? {
            country: kyc.country,
            provider: kyc.provider,
            method: kyc.method,
            maskedIdentifier: kyc.maskedIdentifier,
            status: kyc.status,
            livenessStatus: kyc.livenessStatus,
            verifiedAt: kyc.verifiedAt,
          }
        : null,
      notificationPreferences: preferences ?? null,
      notifications,
    };
  }
}