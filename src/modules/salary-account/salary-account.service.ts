import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import {
  PAYMENT_PROVIDER,
  type PaymentProvider,
} from '../payments/ports/payment-provider.interface';
import { UpdateExpectedSalaryDateDto } from './dto/salary-account.dto';

@Injectable()
export class SalaryAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    @Inject(PAYMENT_PROVIDER) private readonly PAYMENT_PROVIDER: PaymentProvider,
  ) {}

  computeNextExpectedDate(expectedDay: number, referenceDate = new Date()): string {
    const year = referenceDate.getUTCFullYear();
    const month = referenceDate.getUTCMonth();

    const clampDay = (y: number, m: number, day: number): Date => {
      const lastDayOfMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      return new Date(Date.UTC(y, m, Math.min(day, lastDayOfMonth)));
    };

    let candidate = clampDay(year, month, expectedDay);
    const todayUtc = new Date(
      Date.UTC(year, month, referenceDate.getUTCDate()),
    );

    if (candidate < todayUtc) {
      candidate = clampDay(year, month + 1, expectedDay);
    }

    return candidate.toISOString().slice(0, 10);
  }

  async provision(userId: string, ipAddress?: string) {
    const existing = await this.prisma.db.orm.public.SalaryAccount.where({
      userId,
    }).first();

    if (existing && existing.status === 'ACTIVE') {
      return this.getAccount(userId);
    }

    const user = await this.prisma.db.orm.public.User.where({ id: userId }).first();
    if (!user) throw new NotFoundException('User not found.');
    if (!user.phoneNumber) {
      throw new BadRequestException('Phone number is required before provisioning a salary account.');
    }

    const provisioned = await this.PAYMENT_PROVIDER.provisionVirtualAccount({
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phoneNumber,
    });

    await this.prisma.db.transaction(async (tx) => {
      if (existing) {
        await tx.orm.public.SalaryAccount.where({ id: existing.id }).update({
          provider: provisioned.provider,
          providerReference: provisioned.providerReference,
          accountName: provisioned.accountName,
          accountNumber: provisioned.accountNumber,
          bankName: provisioned.bankName,
          bankCode: provisioned.bankCode ?? null,
          currency: provisioned.currency,
          status: provisioned.status,
        });
      } else {
        await tx.orm.public.SalaryAccount.create({
          userId,
          provider: provisioned.provider,
          providerReference: provisioned.providerReference,
          accountName: provisioned.accountName,
          accountNumber: provisioned.accountNumber,
          bankName: provisioned.bankName,
          bankCode: provisioned.bankCode ?? null,
          currency: provisioned.currency,
          status: provisioned.status,
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: userId,
        action: 'SALARY_ACCOUNT_PROVISIONED',
        resource: `SalaryAccount:${userId}`,
        ipAddress: ipAddress ?? null,
      });
    });

    return this.getAccount(userId);
  }

  async getAccount(userId: string) {
    const account = await this.prisma.db.orm.public.SalaryAccount.where({
      userId,
    }).first();

    if (!account) {
      return {
        provisioned: false,
        status: 'NOT_PROVISIONED',
        nextStep: 'PROVISION_SALARY_ACCOUNT',
      };
    }

    const balance = await this.ledgerService.getAccountBalance(
      'SALARY_ACCOUNT',
      account.id,
    );

    return {
      provisioned: true,
      id: account.id,
      provider: account.provider,
      accountName: account.accountName,
      accountNumber: account.accountNumber,
      bankName: account.bankName,
      bankCode: account.bankCode,
      currency: account.currency,
      status: account.status,
      availableBalanceMinor: Number(balance.available),
      pendingOutgoingMinor: Number(balance.pendingOutgoing),
      expectedSalaryDay: account.expectedSalaryDay,
      nextExpectedSalaryDate: account.expectedSalaryDay
        ? this.computeNextExpectedDate(account.expectedSalaryDay)
        : null,
      createdAt: account.createdAt,
    };
  }

  async updateExpectedDate(userId: string, dto: UpdateExpectedSalaryDateDto) {
    const account = await this.prisma.db.orm.public.SalaryAccount.where({
      userId,
    }).first();

    if (!account) {
      throw new NotFoundException('Provision your salary account before setting an expected salary date.');
    }

    await this.prisma.db.orm.public.SalaryAccount.where({ id: account.id }).update({
      expectedSalaryDay: dto.expectedSalaryDay,
    });

    return {
      expectedSalaryDay: dto.expectedSalaryDay,
      nextExpectedSalaryDate: this.computeNextExpectedDate(dto.expectedSalaryDay),
    };
  }
}