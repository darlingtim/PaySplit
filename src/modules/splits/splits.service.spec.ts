import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { PAYMENT_PROVIDER } from '../payments/ports/payment-provider.interface';
import { SplitsService } from './splits.service';

describe('SplitsService', () => {
  let service: SplitsService;
  let mockPrismaService: {
    db: {
      orm: {
        public: {
          SalaryAccount: { where: jest.Mock };
          SplitRule: { where: jest.Mock };
          Wallet: { where: jest.Mock };
          Beneficiary: { where: jest.Mock };
          SplitExecution: { where: jest.Mock; create: jest.Mock };
          SplitExecutionItem: { where: jest.Mock; create: jest.Mock };
          LedgerTransaction: { where: jest.Mock };
          Notification: { create: jest.Mock };
        };
      };
    };
  };
  let mockLedgerService: {
    getAccountBalance: jest.Mock;
    recordTransaction: jest.Mock;
  };
  let mockPaymentProvider: {
    transfer: jest.Mock;
    handleWebhook: jest.Mock;
  };

  beforeEach(async () => {
    mockPrismaService = {
      db: {
        orm: {
          public: {
            SalaryAccount: { where: jest.fn() },
            SplitRule: { where: jest.fn() },
            Wallet: { where: jest.fn() },
            Beneficiary: { where: jest.fn() },
            SplitExecution: { where: jest.fn(), create: jest.fn() },
            SplitExecutionItem: { where: jest.fn(), create: jest.fn() },
            LedgerTransaction: { where: jest.fn() },
            Notification: { create: jest.fn() },
          },
        },
      },
    };

    mockLedgerService = {
      getAccountBalance: jest.fn(),
      recordTransaction: jest.fn(),
    };

    mockPaymentProvider = {
      transfer: jest.fn(),
      handleWebhook: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SplitsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: LedgerService, useValue: mockLedgerService },
        { provide: PAYMENT_PROVIDER, useValue: mockPaymentProvider },
      ],
    }).compile();

    service = module.get<SplitsService>(SplitsService);
    jest.clearAllMocks();
  });

  it('computes percentage rules against the original salary base and skips underfunded rules without stopping lower-priority rules', async () => {
    const salaryBase = 100000n; // 1,000.00 NGN in kobo

    mockPrismaService.db.orm.public.SalaryAccount.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({
        id: 'sal-1',
        userId: 'user-1',
        status: 'ACTIVE',
      }),
    });

    mockLedgerService.getAccountBalance.mockResolvedValue({
      available: salaryBase,
      pendingOutgoing: 0n,
    });

    // Priority 1: FIXED 70,000 -> leaves 30,000
    // Priority 2: PERCENTAGE 50% (5000 bps) of original 100,000 = 50,000 -> SKIPPED (only 30,000 left)
    // Priority 3: FIXED 25,000 -> succeeds, leaves 5,000 remainder
    mockPrismaService.db.orm.public.SplitRule.where.mockReturnValue({
      all: jest.fn().mockResolvedValue([
        {
          id: 'rule-3',
          name: 'Small Savings',
          destinationType: 'WALLET',
          walletId: 'wal-3',
          beneficiaryId: null,
          allocationMethod: 'FIXED',
          allocationValue: 25000n,
          priority: 3,
          status: 'ACTIVE',
          createdAt: new Date('2026-12-01T00:00:00Z'),
        },
        {
          id: 'rule-1',
          name: 'Rent',
          destinationType: 'WALLET',
          walletId: 'wal-1',
          beneficiaryId: null,
          allocationMethod: 'FIXED',
          allocationValue: 70000n,
          priority: 1,
          status: 'ACTIVE',
          createdAt: new Date('2026-12-01T00:00:00Z'),
        },
        {
          id: 'rule-2',
          name: 'Half Base',
          destinationType: 'WALLET',
          walletId: 'wal-2',
          beneficiaryId: null,
          allocationMethod: 'PERCENTAGE',
          allocationValue: 5000n,
          priority: 2,
          status: 'ACTIVE',
          createdAt: new Date('2026-12-01T00:00:00Z'),
        },
      ]),
    });

    mockPrismaService.db.orm.public.Wallet.where.mockImplementation(
      ({ id }: { id: string }) => ({
        first: jest.fn().mockResolvedValue({ id, name: `Wallet ${id}` }),
      }),
    );

    const executionUpdate = jest.fn().mockResolvedValue({});
    const executionRecord = {
      id: 'exec-1',
      reference: 'SPL-1',
      triggerType: 'MANUAL',
      salaryAmount: salaryBase,
      allocatedWallets: 95000n,
      transferredOut: 0n,
      remainingSalary: 5000n,
      status: 'PARTIALLY_COMPLETED',
      createdAt: new Date(),
    };

    mockPrismaService.db.orm.public.SplitExecution.where.mockReturnValue({
      first: jest
        .fn()
        .mockResolvedValueOnce(null) // idempotency check in executeRunNow
        .mockResolvedValueOnce(executionRecord), // getExecutionDetail
      update: executionUpdate,
    });

    mockPrismaService.db.orm.public.SplitExecution.create.mockResolvedValue({
      id: 'exec-1',
      reference: 'SPL-1',
    });

    mockLedgerService.recordTransaction.mockResolvedValue({ id: 'ltx-1' });
    mockPrismaService.db.orm.public.SplitExecutionItem.create.mockResolvedValue({});
    mockPrismaService.db.orm.public.SplitExecutionItem.where.mockReturnValue({
      all: jest.fn().mockResolvedValue([]),
    });
    mockPrismaService.db.orm.public.Notification.create.mockResolvedValue({});

    await service.executeRunNow('user-1', 'idem-run-1');

    // Only rule-1 (70,000) and rule-3 (25,000) should post to the ledger
    expect(mockLedgerService.recordTransaction).toHaveBeenCalledTimes(2);

    // rule-2 must be recorded as SKIPPED_INSUFFICIENT_FUNDS with 50% of original 100,000 = 50,000
    expect(mockPrismaService.db.orm.public.SplitExecutionItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        splitRuleId: 'rule-2',
        requestedAmount: 50000n,
        actualAmount: 0n,
        availableAtStep: 30000n,
        status: 'SKIPPED_INSUFFICIENT_FUNDS',
      }),
    );

    expect(executionUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        allocatedWallets: 95000n,
        remainingSalary: 5000n,
        status: 'PARTIALLY_COMPLETED',
      }),
    );
  });

  it('deduplicates repeated Run Now idempotency keys without executing twice', async () => {
    mockPrismaService.db.orm.public.SalaryAccount.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({
        id: 'sal-1',
        userId: 'user-1',
        status: 'ACTIVE',
      }),
    });

    const existingExecution = {
      id: 'exec-existing',
      reference: 'SPL-EXISTING',
      triggerType: 'MANUAL',
      salaryAmount: 100000n,
      allocatedWallets: 100000n,
      transferredOut: 0n,
      remainingSalary: 0n,
      status: 'SUCCESS',
      createdAt: new Date(),
    };

    mockPrismaService.db.orm.public.SplitExecution.where.mockReturnValue({
      first: jest.fn().mockResolvedValue(existingExecution),
    });
    mockPrismaService.db.orm.public.SplitExecutionItem.where.mockReturnValue({
      all: jest.fn().mockResolvedValue([]),
    });

    const result = await service.executeRunNow('user-1', 'idem-duplicate');

    expect(result.id).toBe('exec-existing');
    expect(mockPrismaService.db.orm.public.SplitExecution.create).not.toHaveBeenCalled();
    expect(mockLedgerService.recordTransaction).not.toHaveBeenCalled();
  });

  it('prevents duplicate automatic split execution for the same salary pay-in transaction', async () => {
    const existingAuto = { id: 'exec-auto-1', sourceTransactionId: 'payin-tx-1' };
    mockPrismaService.db.orm.public.SplitExecution.where.mockReturnValue({
      first: jest.fn().mockResolvedValue(existingAuto),
    });

    const result = await service.executeAutomaticForPayIn({
      userId: 'user-1',
      salaryAccountId: 'sal-1',
      sourceTransactionId: 'payin-tx-1',
      salaryAmount: 250000n,
    });

    expect(result).toBe(existingAuto);
    expect(mockPrismaService.db.orm.public.SplitExecution.create).not.toHaveBeenCalled();
  });
});