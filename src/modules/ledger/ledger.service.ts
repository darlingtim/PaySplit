import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export type LedgerAccountType =
  | 'EXTERNAL_SYSTEM'
  | 'SALARY_ACCOUNT'
  | 'WALLET'
  | 'BENEFICIARY_CLEARING'
  | 'FEES';

export type LedgerDirection = 'DEBIT' | 'CREDIT';

export type LedgerTxType =
  | 'SALARY_PAY_IN'
  | 'WALLET_ALLOCATION'
  | 'WALLET_TO_SALARY'
  | 'BENEFICIARY_TRANSFER'
  | 'FEE'
  | 'REVERSAL';

export type LedgerTxStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'RETRYING' | 'REVERSED';

export interface LedgerPostingLine {
  accountType: LedgerAccountType;
  accountId: string;
  direction: LedgerDirection;
  amount: bigint;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

export interface RecordBalancedTransactionInput {
  userId: string;
  reference: string;
  idempotencyKey?: string;
  type: LedgerTxType;
  status: LedgerTxStatus;
  currency?: string;
  amount: bigint;
  description: string;
  providerReference?: string;
  metadata?: Record<string, JsonValue>;
  entries: LedgerPostingLine[];
}

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  private assertBalanced(entries: LedgerPostingLine[]): void {
    if (entries.length < 2) {
      throw new BadRequestException('A double-entry transaction requires at least two entries.');
    }

    let totalDebit = 0n;
    let totalCredit = 0n;

    for (const line of entries) {
      if (line.amount <= 0n) {
        throw new BadRequestException('Ledger entry amount must be greater than zero.');
      }
      if (line.direction === 'DEBIT') {
        totalDebit += line.amount;
      } else {
        totalCredit += line.amount;
      }
    }

    if (totalDebit !== totalCredit) {
      throw new BadRequestException(
        `Unbalanced ledger transaction: debits (${totalDebit}) !== credits (${totalCredit}).`,
      );
    }
  }

  async recordTransaction(input: RecordBalancedTransactionInput) {
    this.assertBalanced(input.entries);
    const currency = input.currency ?? 'NGN';

    if (input.idempotencyKey) {
      const existing = await this.prisma.db.orm.public.LedgerTransaction.where({
        idempotencyKey: input.idempotencyKey,
      }).first();

      if (existing) {
        return existing;
      }
    }

    return this.prisma.db.transaction(async (tx) => {
      const createdTx = await tx.orm.public.LedgerTransaction.create({
        userId: input.userId,
        reference: input.reference,
        idempotencyKey: input.idempotencyKey ?? null,
        type: input.type,
        status: input.status,
        currency,
        amount: input.amount,
        description: input.description,
        providerReference: input.providerReference ?? null,
        metadata: input.metadata ?? null,
      });

      for (const line of input.entries) {
        await tx.orm.public.LedgerEntry.create({
          ledgerTransactionId: createdTx.id,
          accountType: line.accountType,
          accountId: line.accountId,
          direction: line.direction,
          amount: line.amount,
          currency,
        });
      }

      return createdTx;
    });
  }

  async getAccountBalance(
    accountType: LedgerAccountType,
    accountId: string,
  ): Promise<{ available: bigint; pendingOutgoing: bigint }> {
    const entries = await this.prisma.db.orm.public.LedgerEntry.where({
      accountType,
      accountId,
    }).all();

    let available = 0n;
    let pendingOutgoing = 0n;

    for (const entry of entries) {
      const tx = await this.prisma.db.orm.public.LedgerTransaction.where({
        id: entry.ledgerTransactionId,
      }).first();

      if (!tx) continue;

      if (tx.status === 'SUCCESS' || tx.status === 'REVERSED') {
        available += entry.direction === 'CREDIT' ? entry.amount : -entry.amount;
      } else if (
        (tx.status === 'PENDING' || tx.status === 'RETRYING') &&
        entry.direction === 'DEBIT'
      ) {
        // Reserve pending debits so the same funds cannot be spent twice
        available -= entry.amount;
        pendingOutgoing += entry.amount;
      }
    }

    return {
      available: available < 0n ? 0n : available,
      pendingOutgoing,
    };
  }

  async getWalletTotals(walletId: string): Promise<{
    available: bigint;
    totalAllocated: bigint;
    totalMovedToSalary: bigint;
    pendingOutgoing: bigint;
  }> {
    const entries = await this.prisma.db.orm.public.LedgerEntry.where({
      accountType: 'WALLET',
      accountId: walletId,
    }).all();

    let available = 0n;
    let totalAllocated = 0n;
    let totalMovedToSalary = 0n;
    let pendingOutgoing = 0n;

    for (const entry of entries) {
      const tx = await this.prisma.db.orm.public.LedgerTransaction.where({
        id: entry.ledgerTransactionId,
      }).first();

      if (!tx) continue;

      if (tx.status === 'SUCCESS' || tx.status === 'REVERSED') {
        if (entry.direction === 'CREDIT') {
          available += entry.amount;
          if (tx.type === 'WALLET_ALLOCATION') totalAllocated += entry.amount;
        } else {
          available -= entry.amount;
          if (tx.type === 'WALLET_TO_SALARY') totalMovedToSalary += entry.amount;
        }
      } else if (
        (tx.status === 'PENDING' || tx.status === 'RETRYING') &&
        entry.direction === 'DEBIT'
      ) {
        available -= entry.amount;
        pendingOutgoing += entry.amount;
      }
    }

    return {
      available: available < 0n ? 0n : available,
      totalAllocated,
      totalMovedToSalary,
      pendingOutgoing,
    };
  }
}