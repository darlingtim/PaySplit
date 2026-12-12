import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { CreateWalletDto, MoveToSalaryDto, UpdateWalletDto } from './dto/wallets.dto';

@Injectable()
export class WalletsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
  ) {}

  async create(userId: string, dto: CreateWalletDto) {
    const wallet = await this.prisma.db.orm.public.Wallet.create({
      userId,
      name: dto.name.trim(),
      category: dto.category,
      currency: 'NGN',
      targetAmount: dto.targetAmountMinor !== undefined ? BigInt(dto.targetAmountMinor) : null,
      description: dto.description?.trim() ?? null,
    });

    return {
      id: wallet.id,
      name: wallet.name,
      category: wallet.category,
      currency: wallet.currency,
      availableBalanceMinor: 0,
      targetAmountMinor: wallet.targetAmount ? Number(wallet.targetAmount) : null,
      description: wallet.description,
      createdAt: wallet.createdAt,
    };
  }

  async findAll(userId: string) {
    const wallets = await this.prisma.db.orm.public.Wallet.where({ userId }).all();
    return Promise.all(
      wallets.map(async (w) => {
        const totals = await this.ledgerService.getWalletTotals(w.id);
        const target = w.targetAmount ? Number(w.targetAmount) : null;
        const available = Number(totals.available);

        return {
          id: w.id,
          name: w.name,
          category: w.category,
          currency: w.currency,
          availableBalanceMinor: available,
          pendingOutgoingMinor: Number(totals.pendingOutgoing),
          targetAmountMinor: target,
          targetProgressPercent:
            target && target > 0 ? Math.min(100, Math.round((available / target) * 100)) : null,
          description: w.description,
          createdAt: w.createdAt,
        };
      }),
    );
  }

  async findOne(userId: string, walletId: string) {
    const wallet = await this.prisma.db.orm.public.Wallet.where({
      id: walletId,
      userId,
    }).first();

    if (!wallet) throw new NotFoundException('Wallet not found.');

    const totals = await this.ledgerService.getWalletTotals(wallet.id);
    const target = wallet.targetAmount ? Number(wallet.targetAmount) : null;
    const available = Number(totals.available);

    const entries = await this.prisma.db.orm.public.LedgerEntry.where({
      accountType: 'WALLET',
      accountId: wallet.id,
    }).all();

    const recentActivity = (
      await Promise.all(
        entries.slice(-10).map(async (e) => {
          const tx = await this.prisma.db.orm.public.LedgerTransaction.where({
            id: e.ledgerTransactionId,
          }).first();
          return tx
            ? {
                reference: tx.reference,
                type: tx.type,
                direction: e.direction,
                amountMinor: Number(e.amount),
                status: tx.status,
                description: tx.description,
                createdAt: tx.createdAt,
              }
            : null;
        }),
      )
    ).filter(Boolean);

    return {
      id: wallet.id,
      name: wallet.name,
      category: wallet.category,
      currency: wallet.currency,
      availableBalanceMinor: available,
      totalAllocatedMinor: Number(totals.totalAllocated),
      totalMovedToSalaryMinor: Number(totals.totalMovedToSalary),
      pendingOutgoingMinor: Number(totals.pendingOutgoing),
      targetAmountMinor: target,
      targetProgressPercent:
        target && target > 0 ? Math.min(100, Math.round((available / target) * 100)) : null,
      description: wallet.description,
      recentActivity,
      createdAt: wallet.createdAt,
      updatedAt: wallet.updatedAt,
    };
  }

  async update(userId: string, walletId: string, dto: UpdateWalletDto) {
    const wallet = await this.prisma.db.orm.public.Wallet.where({
      id: walletId,
      userId,
    }).first();

    if (!wallet) throw new NotFoundException('Wallet not found.');

    const targetAmount =
      dto.targetAmountMinor === null
        ? null
        : dto.targetAmountMinor !== undefined
          ? BigInt(dto.targetAmountMinor)
          : wallet.targetAmount;

    await this.prisma.db.orm.public.Wallet.where({ id: wallet.id }).update({
      name: dto.name?.trim() ?? wallet.name,
      category: dto.category ?? wallet.category,
      targetAmount,
      description: dto.description !== undefined ? dto.description.trim() : wallet.description,
    });

    return this.findOne(userId, walletId);
  }

  async remove(userId: string, walletId: string) {
    const wallet = await this.prisma.db.orm.public.Wallet.where({
      id: walletId,
      userId,
    }).first();

    if (!wallet) throw new NotFoundException('Wallet not found.');

    const totals = await this.ledgerService.getWalletTotals(wallet.id);
    if (totals.available > 0n || totals.pendingOutgoing > 0n) {
      throw new BadRequestException(
        'Cannot delete a wallet with a non-zero balance or pending transactions. Move funds to your salary account first.',
      );
    }

    await this.prisma.db.orm.public.Wallet.where({ id: wallet.id }).delete();
    return { deleted: true, id: walletId };
  }

  async moveToSalary(
    userId: string,
    walletId: string,
    dto: MoveToSalaryDto,
    ipAddress?: string,
  ) {
    const wallet = await this.prisma.db.orm.public.Wallet.where({
      id: walletId,
      userId,
    }).first();

    if (!wallet) throw new NotFoundException('Wallet not found.');

    const salaryAccount = await this.prisma.db.orm.public.SalaryAccount.where({
      userId,
    }).first();

    if (!salaryAccount || salaryAccount.status !== 'ACTIVE') {
      throw new BadRequestException('An active dedicated salary account is required.');
    }

    const amount = BigInt(dto.amountMinor);
    const idempotencyKey =
      dto.idempotencyKey ?? `w2s_${walletId}_${dto.amountMinor}_${Date.now()}`;

    const existingTx = await this.prisma.db.orm.public.LedgerTransaction.where({
      idempotencyKey,
    }).first();

    if (existingTx) {
      return {
        reference: existingTx.reference,
        status: existingTx.status,
        amountMinor: Number(existingTx.amount),
        idempotentReplay: true,
      };
    }

    const totals = await this.ledgerService.getWalletTotals(wallet.id);
    if (amount > totals.available) {
      throw new BadRequestException(
        `Insufficient wallet balance. Available: ${totals.available} minor units.`,
      );
    }

    const reference = `W2S-${crypto.randomUUID()}`;
    const ledgerTx = await this.ledgerService.recordTransaction({
      userId,
      reference,
      idempotencyKey,
      type: 'WALLET_TO_SALARY',
      status: 'SUCCESS',
      currency: wallet.currency,
      amount,
      description: `Internal transfer from ${wallet.name} wallet to Salary Account`,
      entries: [
        {
          accountType: 'WALLET',
          accountId: wallet.id,
          direction: 'DEBIT',
          amount,
        },
        {
          accountType: 'SALARY_ACCOUNT',
          accountId: salaryAccount.id,
          direction: 'CREDIT',
          amount,
        },
      ],
    });

    await this.prisma.db.orm.public.AuditLog.create({
      actorId: userId,
      action: 'WALLET_MOVED_TO_SALARY',
      resource: `Wallet:${wallet.id}`,
      ipAddress: ipAddress ?? null,
    });

    return {
      reference: ledgerTx.reference,
      status: ledgerTx.status,
      amountMinor: Number(ledgerTx.amount),
      sourceWalletId: wallet.id,
      destinationSalaryAccountId: salaryAccount.id,
      feeMinor: 0,
    };
  }
}