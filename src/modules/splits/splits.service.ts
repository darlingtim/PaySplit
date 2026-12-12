import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import {
  PAYMENT_PROVIDER,
  type PaymentProvider,
} from '../payments/ports/payment-provider.interface';

interface EvaluatedRulePlan {
  splitRuleId: string;
  ruleName: string;
  destinationType: 'WALLET' | 'BENEFICIARY';
  destinationId: string;
  destinationName: string;
  recipientCode: string | null;
  allocationMethod: 'FIXED' | 'PERCENTAGE';
  priority: number;
  requestedAmount: bigint;
  availableAtStep: bigint;
  canFund: boolean;
}

@Injectable()
export class SplitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    @Inject(PAYMENT_PROVIDER) private readonly paymentProvider: PaymentProvider,
  ) {}

  private computeRequestedAmount(
    salaryBase: bigint,
    method: 'FIXED' | 'PERCENTAGE',
    value: bigint,
  ): bigint {
    if (method === 'FIXED') {
      return value;
    }
    // Consistent floor rounding on original confirmed salary base (basis points / 10000)
    return (salaryBase * value) / 10000n;
  }

  private async buildExecutionPlan(userId: string, salaryBase: bigint) {
    const activeRules = await this.prisma.db.orm.public.SplitRule.where({
      userId,
      status: 'ACTIVE',
      isDeleted: false,
    }).all();

    const ordered = activeRules.sort(
      (a, b) => a.priority - b.priority || a.createdAt.getTime() - b.createdAt.getTime(),
    );

    let remaining = salaryBase;
    const plan: EvaluatedRulePlan[] = [];

    for (const rule of ordered) {
      let destinationId = '';
      let destinationName = 'Unknown Destination';
      let recipientCode: string | null = null;

      if (rule.destinationType === 'WALLET' && rule.walletId) {
        const wallet = await this.prisma.db.orm.public.Wallet.where({
          id: rule.walletId,
        }).first();
        if (!wallet) continue;
        destinationId = wallet.id;
        destinationName = wallet.name;
      } else if (rule.destinationType === 'BENEFICIARY' && rule.beneficiaryId) {
        const ben = await this.prisma.db.orm.public.Beneficiary.where({
          id: rule.beneficiaryId,
          isDeleted: false,
        }).first();
        if (!ben) continue;
        destinationId = ben.id;
        destinationName = ben.name;
        recipientCode = ben.recipientCode;
      } else {
        continue;
      }

      const requestedAmount = this.computeRequestedAmount(
        salaryBase,
        rule.allocationMethod,
        rule.allocationValue,
      );

      const availableAtStep = remaining;
      const canFund = requestedAmount > 0n && remaining >= requestedAmount;
      if (canFund) {
        remaining -= requestedAmount;
      }

      plan.push({
        splitRuleId: rule.id,
        ruleName: rule.name,
        destinationType: rule.destinationType,
        destinationId,
        destinationName,
        recipientCode,
        allocationMethod: rule.allocationMethod,
        priority: rule.priority,
        requestedAmount,
        availableAtStep,
        canFund,
      });
    }

    return { plan, expectedRemaining: remaining };
  }

  async previewRunNow(userId: string) {
    const salaryAccount = await this.prisma.db.orm.public.SalaryAccount.where({
      userId,
    }).first();
    if (!salaryAccount || salaryAccount.status !== 'ACTIVE') {
      throw new BadRequestException('An active salary account is required.');
    }

    const balance = await this.ledgerService.getAccountBalance(
      'SALARY_ACCOUNT',
      salaryAccount.id,
    );

    if (balance.available <= 0n) {
      throw new BadRequestException('No unallocated salary funds available to split.');
    }

    const { plan, expectedRemaining } = await this.buildExecutionPlan(
      userId,
      balance.available,
    );

    return {
      availableSalaryMinor: Number(balance.available),
      expectedRemainingMinor: Number(expectedRemaining),
      items: plan.map((item) => ({
        splitRuleId: item.splitRuleId,
        ruleName: item.ruleName,
        destinationType: item.destinationType,
        destinationId: item.destinationId,
        destinationName: item.destinationName,
        allocationMethod: item.allocationMethod,
        priority: item.priority,
        requestedAmountMinor: Number(item.requestedAmount),
        availableAtStepMinor: Number(item.availableAtStep),
        willExecute: item.canFund,
        skipReason: item.canFund ? null : 'Insufficient remaining salary funds',
      })),
    };
  }

  async executeRunNow(userId: string, idempotencyKey?: string) {
    const salaryAccount = await this.prisma.db.orm.public.SalaryAccount.where({
      userId,
    }).first();
    if (!salaryAccount || salaryAccount.status !== 'ACTIVE') {
      throw new BadRequestException('An active salary account is required.');
    }

    const effectiveKey = idempotencyKey ?? `manual_${userId}_${Date.now()}`;
    const existing = await this.prisma.db.orm.public.SplitExecution.where({
      idempotencyKey: effectiveKey,
    }).first();

    if (existing) {
      return this.getExecutionDetail(userId, existing.id);
    }

    const balance = await this.ledgerService.getAccountBalance(
      'SALARY_ACCOUNT',
      salaryAccount.id,
    );

    if (balance.available <= 0n) {
      throw new BadRequestException('No unallocated salary funds available to split.');
    }

    return this.runSplitEngine({
      userId,
      salaryAccountId: salaryAccount.id,
      salaryAmount: balance.available,
      triggerType: 'MANUAL',
      idempotencyKey: effectiveKey,
    });
  }

  async executeAutomaticForPayIn(params: {
    userId: string;
    salaryAccountId: string;
    sourceTransactionId: string;
    salaryAmount: bigint;
    triggeredByAdminId?: string;
  }) {
    const existing = await this.prisma.db.orm.public.SplitExecution.where({
      sourceTransactionId: params.sourceTransactionId,
    }).first();

    if (existing) {
      return existing;
    }

    return this.runSplitEngine({
      userId: params.userId,
      salaryAccountId: params.salaryAccountId,
      salaryAmount: params.salaryAmount,
      triggerType: 'AUTOMATIC',
      idempotencyKey: `auto_${params.sourceTransactionId}`,
      sourceTransactionId: params.sourceTransactionId,
      triggeredByAdminId: params.triggeredByAdminId,
    });
  }

  private async runSplitEngine(params: {
    userId: string;
    salaryAccountId: string;
    salaryAmount: bigint;
    triggerType: 'AUTOMATIC' | 'MANUAL';
    idempotencyKey: string;
    sourceTransactionId?: string;
    triggeredByAdminId?: string;
  }) {
    const { plan } = await this.buildExecutionPlan(params.userId, params.salaryAmount);
    const executionRef = `SPL-${crypto.randomUUID()}`;

    const execution = await this.prisma.db.orm.public.SplitExecution.create({
      userId: params.userId,
      reference: executionRef,
      idempotencyKey: params.idempotencyKey,
      triggerType: params.triggerType,
      sourceTransactionId: params.sourceTransactionId ?? null,
      salaryAmount: params.salaryAmount,
      status: 'PENDING',
      triggeredByAdminId: params.triggeredByAdminId ?? null,
    });

    let allocatedWallets = 0n;
    let transferredOut = 0n;
    let remaining = params.salaryAmount;
    let succeededOrPending = 0;
    let skippedOrFailed = 0;
    let hasPending = false;

    for (const item of plan) {
      if (!item.canFund) {
        skippedOrFailed++;
        await this.prisma.db.orm.public.SplitExecutionItem.create({
          splitExecutionId: execution.id,
          splitRuleId: item.splitRuleId,
          ruleName: item.ruleName,
          destinationType: item.destinationType,
          destinationId: item.destinationId,
          destinationName: item.destinationName,
          allocationMethod: item.allocationMethod,
          priority: item.priority,
          requestedAmount: item.requestedAmount,
          actualAmount: 0n,
          availableAtStep: item.availableAtStep,
          status: 'SKIPPED_INSUFFICIENT_FUNDS',
          reason: `Requested ${item.requestedAmount} minor units, only ${item.availableAtStep} available.`,
        });
        continue;
      }

      if (item.destinationType === 'WALLET') {
        const txRef = `WALLOC-${crypto.randomUUID()}`;
        const ledgerTx = await this.ledgerService.recordTransaction({
          userId: params.userId,
          reference: txRef,
          idempotencyKey: `${execution.id}_${item.splitRuleId}`,
          type: 'WALLET_ALLOCATION',
          status: 'SUCCESS',
          amount: item.requestedAmount,
          description: `Split allocation to ${item.destinationName} wallet`,
          entries: [
            {
              accountType: 'SALARY_ACCOUNT',
              accountId: params.salaryAccountId,
              direction: 'DEBIT',
              amount: item.requestedAmount,
            },
            {
              accountType: 'WALLET',
              accountId: item.destinationId,
              direction: 'CREDIT',
              amount: item.requestedAmount,
            },
          ],
        });

        remaining -= item.requestedAmount;
        allocatedWallets += item.requestedAmount;
        succeededOrPending++;

        await this.prisma.db.orm.public.SplitExecutionItem.create({
          splitExecutionId: execution.id,
          splitRuleId: item.splitRuleId,
          ruleName: item.ruleName,
          destinationType: 'WALLET',
          destinationId: item.destinationId,
          destinationName: item.destinationName,
          allocationMethod: item.allocationMethod,
          priority: item.priority,
          requestedAmount: item.requestedAmount,
          actualAmount: item.requestedAmount,
          availableAtStep: item.availableAtStep,
          status: 'SUCCESS',
          ledgerTransactionId: ledgerTx.id,
        });
      } else {
        const transferRef = `PAYOUT-${crypto.randomUUID()}`;
        if (!item.recipientCode) {
          skippedOrFailed++;
          await this.prisma.db.orm.public.SplitExecutionItem.create({
            splitExecutionId: execution.id,
            splitRuleId: item.splitRuleId,
            ruleName: item.ruleName,
            destinationType: 'BENEFICIARY',
            destinationId: item.destinationId,
            destinationName: item.destinationName,
            allocationMethod: item.allocationMethod,
            priority: item.priority,
            requestedAmount: item.requestedAmount,
            actualAmount: 0n,
            availableAtStep: item.availableAtStep,
            status: 'FAILED',
            reason: 'Beneficiary is missing a payment provider recipient code.',
          });
          continue;
        }

        const ledgerTx = await this.ledgerService.recordTransaction({
          userId: params.userId,
          reference: transferRef,
          idempotencyKey: transferRef,
          type: 'BENEFICIARY_TRANSFER',
          status: 'PENDING',
          amount: item.requestedAmount,
          description: `Beneficiary transfer to ${item.destinationName}`,
          entries: [
            {
              accountType: 'SALARY_ACCOUNT',
              accountId: params.salaryAccountId,
              direction: 'DEBIT',
              amount: item.requestedAmount,
            },
            {
              accountType: 'BENEFICIARY_CLEARING',
              accountId: item.destinationId,
              direction: 'CREDIT',
              amount: item.requestedAmount,
            },
          ],
        });

        try {
          const transferResult = await this.paymentProvider.transfer({
            amountMinor: item.requestedAmount,
            recipientCode: item.recipientCode,
            reference: transferRef,
            reason: `PaySplit: ${item.ruleName}`,
          });

          const itemStatus =
            transferResult.status === 'SUCCESS'
              ? 'SUCCESS'
              : transferResult.status === 'FAILED'
                ? 'FAILED'
                : 'PENDING';

          await this.prisma.db.orm.public.LedgerTransaction.where({
            id: ledgerTx.id,
          }).update({
            status: transferResult.status,
            providerReference: transferResult.providerReference,
          });

          if (itemStatus === 'FAILED') {
            skippedOrFailed++;
            await this.recordTransferReversal(
              params.userId,
              params.salaryAccountId,
              item.destinationId,
              item.requestedAmount,
              transferRef,
              transferResult.failureReason ?? 'Provider transfer failed.',
            );
          } else {
            remaining -= item.requestedAmount;
            transferredOut += item.requestedAmount;
            succeededOrPending++;
            if (itemStatus === 'PENDING') hasPending = true;
          }

          await this.prisma.db.orm.public.SplitExecutionItem.create({
            splitExecutionId: execution.id,
            splitRuleId: item.splitRuleId,
            ruleName: item.ruleName,
            destinationType: 'BENEFICIARY',
            destinationId: item.destinationId,
            destinationName: item.destinationName,
            allocationMethod: item.allocationMethod,
            priority: item.priority,
            requestedAmount: item.requestedAmount,
            actualAmount: itemStatus === 'FAILED' ? 0n : item.requestedAmount,
            availableAtStep: item.availableAtStep,
            status: itemStatus,
            reason: transferResult.failureReason ?? null,
            ledgerTransactionId: ledgerTx.id,
            transferReference: transferRef,
          });
        } catch (err) {
          // Uncertain timeout: keep PENDING so webhook/reconciliation resolves it safely
          hasPending = true;
          succeededOrPending++;
          remaining -= item.requestedAmount;
          transferredOut += item.requestedAmount;

          await this.prisma.db.orm.public.SplitExecutionItem.create({
            splitExecutionId: execution.id,
            splitRuleId: item.splitRuleId,
            ruleName: item.ruleName,
            destinationType: 'BENEFICIARY',
            destinationId: item.destinationId,
            destinationName: item.destinationName,
            allocationMethod: item.allocationMethod,
            priority: item.priority,
            requestedAmount: item.requestedAmount,
            actualAmount: item.requestedAmount,
            availableAtStep: item.availableAtStep,
            status: 'PENDING',
            reason: err instanceof Error ? err.message : 'Awaiting provider confirmation.',
            ledgerTransactionId: ledgerTx.id,
            transferReference: transferRef,
          });
        }
      }
    }

    const overallStatus =
      hasPending
        ? 'PENDING'
        : succeededOrPending === 0 && skippedOrFailed > 0
          ? 'FAILED'
          : skippedOrFailed > 0
            ? 'PARTIALLY_COMPLETED'
            : 'SUCCESS';

    await this.prisma.db.orm.public.SplitExecution.where({ id: execution.id }).update({
      allocatedWallets,
      transferredOut,
      remainingSalary: remaining,
      status: overallStatus,
    });

    await this.prisma.db.orm.public.Notification.create({
      userId: params.userId,
      type: 'SPLIT_EXECUTED',
      title: `Salary Split ${overallStatus.replace('_', ' ')}`,
      body: `Processed ${params.salaryAmount} minor units: ${allocatedWallets} to wallets, ${transferredOut} to beneficiaries, ${remaining} remaining.`,
    });

    return this.getExecutionDetail(params.userId, execution.id);
  }

  private async recordTransferReversal(
    userId: string,
    salaryAccountId: string,
    beneficiaryId: string,
    amount: bigint,
    originalTransferRef: string,
    reason: string,
  ) {
    await this.ledgerService.recordTransaction({
      userId,
      reference: `REV-${originalTransferRef}`,
      idempotencyKey: `rev_${originalTransferRef}`,
      type: 'REVERSAL',
      status: 'SUCCESS',
      amount,
      description: `Reversal for failed/reversed transfer ${originalTransferRef}: ${reason}`,
      entries: [
        {
          accountType: 'BENEFICIARY_CLEARING',
          accountId: beneficiaryId,
          direction: 'DEBIT',
          amount,
        },
        {
          accountType: 'SALARY_ACCOUNT',
          accountId: salaryAccountId,
          direction: 'CREDIT',
          amount,
        },
      ],
    });
  }

  async handlePaymentWebhook(rawBody: string, signature?: string) {
    const event = await this.paymentProvider.handleWebhook(rawBody, signature);

    if (event.eventType === 'IGNORED') {
      return { received: true, ignored: true };
    }

    if (event.eventType === 'PAY_IN_SUCCESS' && event.amountMinor && event.customerEmail) {
      const user = await this.prisma.db.orm.public.User.where({
        email: event.customerEmail.toLowerCase(),
      }).first();
      if (!user) return { received: true, ignored: true };

      const salaryAccount = await this.prisma.db.orm.public.SalaryAccount.where({
        userId: user.id,
      }).first();
      if (!salaryAccount) return { received: true, ignored: true };

      const payInTx = await this.ledgerService.recordTransaction({
        userId: user.id,
        reference: `PAYIN-${event.reference}`,
        idempotencyKey: `payin_${event.reference}`,
        type: 'SALARY_PAY_IN',
        status: 'SUCCESS',
        currency: event.currency ?? 'NGN',
        amount: event.amountMinor,
        description: `Confirmed salary pay-in (${event.reference})`,
        providerReference: event.providerReference ?? event.reference,
        entries: [
          {
            accountType: 'EXTERNAL_SYSTEM',
            accountId: 'SYSTEM',
            direction: 'DEBIT',
            amount: event.amountMinor,
          },
          {
            accountType: 'SALARY_ACCOUNT',
            accountId: salaryAccount.id,
            direction: 'CREDIT',
            amount: event.amountMinor,
          },
        ],
      });

      await this.executeAutomaticForPayIn({
        userId: user.id,
        salaryAccountId: salaryAccount.id,
        sourceTransactionId: payInTx.id,
        salaryAmount: event.amountMinor,
      });

      return { received: true, processed: 'PAY_IN_SUCCESS' };
    }

    if (
      event.eventType === 'TRANSFER_SUCCESS' ||
      event.eventType === 'TRANSFER_FAILED' ||
      event.eventType === 'TRANSFER_REVERSED'
    ) {
      const item = await this.prisma.db.orm.public.SplitExecutionItem.where({
        transferReference: event.reference,
      }).first();
      if (!item || !item.ledgerTransactionId) {
        return { received: true, ignored: true };
      }

      const ledgerTx = await this.prisma.db.orm.public.LedgerTransaction.where({
        id: item.ledgerTransactionId,
      }).first();
      if (!ledgerTx) return { received: true, ignored: true };

      // Do not regress finalized states
      if (ledgerTx.status === 'SUCCESS' && event.eventType === 'TRANSFER_SUCCESS') {
        return { received: true, duplicate: true };
      }

      const newStatus =
        event.eventType === 'TRANSFER_SUCCESS'
          ? 'SUCCESS'
          : event.eventType === 'TRANSFER_REVERSED'
            ? 'REVERSED'
            : 'FAILED';

      await this.prisma.db.orm.public.LedgerTransaction.where({ id: ledgerTx.id }).update({
        status: newStatus,
      });

      await this.prisma.db.orm.public.SplitExecutionItem.where({ id: item.id }).update({
        status: newStatus,
        actualAmount: newStatus === 'SUCCESS' ? item.requestedAmount : 0n,
        reason: event.reason ?? item.reason,
      });

      if (newStatus === 'FAILED' || newStatus === 'REVERSED') {
        const salaryAccount = await this.prisma.db.orm.public.SalaryAccount.where({
          userId: ledgerTx.userId,
        }).first();
        if (salaryAccount) {
          await this.recordTransferReversal(
            ledgerTx.userId,
            salaryAccount.id,
            item.destinationId,
            item.requestedAmount,
            event.reference,
            event.reason ?? newStatus,
          );
        }
      }

      return { received: true, processed: event.eventType };
    }

    return { received: true };
  }

  async getHistory(userId: string) {
    const executions = await this.prisma.db.orm.public.SplitExecution.where({
      userId,
    }).all();

    return executions
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((e) => ({
        id: e.id,
        reference: e.reference,
        triggerType: e.triggerType,
        salaryAmountMinor: Number(e.salaryAmount),
        allocatedWalletsMinor: Number(e.allocatedWallets),
        transferredOutMinor: Number(e.transferredOut),
        remainingSalaryMinor: Number(e.remainingSalary),
        status: e.status,
        createdAt: e.createdAt,
      }));
  }

  async getExecutionDetail(userId: string, executionId: string) {
    const execution = await this.prisma.db.orm.public.SplitExecution.where({
      id: executionId,
      userId,
    }).first();

    if (!execution) throw new NotFoundException('Split execution not found.');

    const items = await this.prisma.db.orm.public.SplitExecutionItem.where({
      splitExecutionId: execution.id,
    }).all();

    return {
      id: execution.id,
      reference: execution.reference,
      triggerType: execution.triggerType,
      salaryAmountMinor: Number(execution.salaryAmount),
      allocatedWalletsMinor: Number(execution.allocatedWallets),
      transferredOutMinor: Number(execution.transferredOut),
      remainingSalaryMinor: Number(execution.remainingSalary),
      status: execution.status,
      createdAt: execution.createdAt,
      items: items
        .sort((a, b) => a.priority - b.priority)
        .map((i) => ({
          id: i.id,
          splitRuleId: i.splitRuleId,
          ruleName: i.ruleName,
          destinationType: i.destinationType,
          destinationId: i.destinationId,
          destinationName: i.destinationName,
          allocationMethod: i.allocationMethod,
          priority: i.priority,
          requestedAmountMinor: Number(i.requestedAmount),
          actualAmountMinor: Number(i.actualAmount),
          availableAtStepMinor: Number(i.availableAtStep),
          status: i.status,
          reason: i.reason,
          transferReference: i.transferReference,
        })),
    };
  }
}