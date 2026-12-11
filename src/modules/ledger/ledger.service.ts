import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export type EntryDirection = 'DEBIT' | 'CREDIT';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';

export interface PostingLine {
  accountId: string;
  direction: EntryDirection;
  amountMinor: bigint; // Always positive integer minor units (e.g. kobo)
  currency: string;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

export interface PostJournalInput {
  reference: string;
  idempotencyKey: string;
  type: string; // e.g. 'SALARY_RECEIPT' | 'WALLET_ALLOCATION' | 'BENEFICIARY_PAYOUT' | 'REVERSAL'
  currency: string;
  description: string;
  status?: TransactionStatus;
  providerRef?: string;
  metadata?: JsonValue;
  lines: PostingLine[];
}

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Validates the core double-entry invariant:
   * - At least 2 lines (one debit, one credit)
   * - Every amount is a positive integer in minor units (> 0n)
   * - All lines match the transaction currency
   * - SUM(DEBIT) === SUM(CREDIT)
   */
  validateBalancedLines(lines: PostingLine[], expectedCurrency: string): void {
    if (lines.length < 2) {
      throw new BadRequestException(
        'A double-entry journal transaction requires at least 2 posting lines.',
      );
    }

    let totalDebits = 0n;
    let totalCredits = 0n;

    for (const line of lines) {
      if (line.amountMinor <= 0n) {
        throw new BadRequestException(
          'Ledger entry amountMinor must be a positive integer.',
        );
      }
      if (line.currency !== expectedCurrency) {
        throw new BadRequestException(
          `Currency mismatch: expected ${expectedCurrency}, got ${line.currency}.`,
        );
      }

      if (line.direction === 'DEBIT') {
        totalDebits += line.amountMinor;
      } else {
        totalCredits += line.amountMinor;
      }
    }

    if (totalDebits !== totalCredits) {
      throw new BadRequestException(
        `Unbalanced journal entry: debits (${totalDebits}) !== credits (${totalCredits}).`,
      );
    }
  }

  /**
   * Atomically posts an immutable, balanced journal transaction.
   * Idempotent: if idempotencyKey already exists, returns the existing transaction
   * without creating duplicate ledger entries.
   */
  async postTransaction(input: PostJournalInput) {
    this.validateBalancedLines(input.lines, input.currency);

    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.JournalTransaction
        .where({ idempotencyKey: input.idempotencyKey })
        .include('entries')
        .first();

      if (existing) {
        return existing;
      }

      const created = await tx.orm.public.JournalTransaction.create({
        reference: input.reference,
        idempotencyKey: input.idempotencyKey,
        type: input.type,
        status: input.status ?? 'COMPLETED',
        currency: input.currency,
        description: input.description,
        providerRef: input.providerRef ?? null,
        metadata: input.metadata ?? null,
      });

      for (const line of input.lines) {
        await tx.orm.public.LedgerEntry.create({
          journalTransactionId: created.id,
          accountId: line.accountId,
          direction: line.direction,
          amountMinor: line.amountMinor,
          currency: line.currency,
        });
      }

      return tx.orm.public.JournalTransaction
        .where({ id: created.id })
        .include('entries')
        .first();
    });
  }

  /**
   * Reverses an existing transaction by posting an equal-and-opposite
   * counter-entry instead of mutating or deleting historical records.
   */
  async reverseTransaction(transactionId: string, idempotencyKey: string, reason: string) {
    return this.prisma.db.transaction(async (tx) => {
      const existingReversal = await tx.orm.public.JournalTransaction
        .where({ idempotencyKey })
        .include('entries')
        .first();

      if (existingReversal) {
        return existingReversal;
      }

      const original = await tx.orm.public.JournalTransaction
        .where({ id: transactionId })
        .include('entries')
        .first();

      if (!original) {
        throw new NotFoundException(`Transaction ${transactionId} not found.`);
      }

      if (original.status === 'REVERSED') {
        throw new BadRequestException(`Transaction ${transactionId} is already reversed.`);
      }

      const reversal = await tx.orm.public.JournalTransaction.create({
        reference: `REV-${original.reference}`,
        idempotencyKey,
        type: 'REVERSAL',
        status: 'COMPLETED',
        currency: original.currency,
        description: `Reversal of ${original.reference}: ${reason}`,
      });

      for (const entry of original.entries) {
        await tx.orm.public.LedgerEntry.create({
          journalTransactionId: reversal.id,
          accountId: entry.accountId,
          direction: entry.direction === 'DEBIT' ? 'CREDIT' : 'DEBIT',
          amountMinor: BigInt(entry.amountMinor),
          currency: entry.currency,
        });
      }

      await tx.orm.public.JournalTransaction
        .where({ id: original.id })
        .update({ status: 'REVERSED' });

      return tx.orm.public.JournalTransaction
        .where({ id: reversal.id })
        .include('entries')
        .first();
    });
  }

   /**
   * Derives an account's authoritative balance from immutable ledger entries
   * (SUM(CREDIT) - SUM(DEBIT)) across COMPLETED and PENDING transactions.
   */
  async getAccountBalance(accountId: string): Promise<bigint> {
    const entries = await this.prisma.db.orm.public.LedgerEntry
      .where({ accountId })
      .include('journalTransaction')
      .all();

    let balance = 0n;
    for (const entry of entries) {
      const status = entry.journalTransaction?.status;
      if (status !== 'COMPLETED' && status !== 'PENDING') {
        continue;
      }
      const amount = BigInt(entry.amountMinor);
      balance += entry.direction === 'CREDIT' ? amount : -amount;
    }
    return balance;
  }
}