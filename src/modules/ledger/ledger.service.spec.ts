import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from './ledger.service';

describe('LedgerService', () => {
  let service: LedgerService;
  let mockTx: {
    orm: {
      public: {
        LedgerTransaction: { create: jest.Mock };
        LedgerEntry: { create: jest.Mock };
      };
    };
  };
  let mockPrismaService: {
    db: {
      transaction: jest.Mock;
      orm: {
        public: {
          LedgerTransaction: { where: jest.Mock };
          LedgerEntry: { where: jest.Mock };
        };
      };
    };
  };

  beforeEach(async () => {
    mockTx = {
      orm: {
        public: {
          LedgerTransaction: { create: jest.fn() },
          LedgerEntry: { create: jest.fn() },
        },
      },
    };

    mockPrismaService = {
      db: {
        transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
          cb(mockTx),
        ),
        orm: {
          public: {
            LedgerTransaction: { where: jest.fn() },
            LedgerEntry: { where: jest.fn() },
          },
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LedgerService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<LedgerService>(LedgerService);
    jest.clearAllMocks();
  });

  it('rejects unbalanced debit and credit postings', async () => {
    await expect(
      service.recordTransaction({
        userId: 'user-1',
        reference: 'REF-1',
        type: 'WALLET_ALLOCATION',
        status: 'SUCCESS',
        amount: 50000n,
        description: 'Unbalanced test',
        entries: [
          { accountType: 'SALARY_ACCOUNT', accountId: 'sal-1', direction: 'DEBIT', amount: 50000n },
          { accountType: 'WALLET', accountId: 'wal-1', direction: 'CREDIT', amount: 40000n },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrismaService.db.transaction).not.toHaveBeenCalled();
  });

  it('rejects entries with zero or negative minor-unit amounts', async () => {
    await expect(
      service.recordTransaction({
        userId: 'user-1',
        reference: 'REF-2',
        type: 'WALLET_ALLOCATION',
        status: 'SUCCESS',
        amount: 0n,
        description: 'Zero amount test',
        entries: [
          { accountType: 'SALARY_ACCOUNT', accountId: 'sal-1', direction: 'DEBIT', amount: 0n },
          { accountType: 'WALLET', accountId: 'wal-1', direction: 'CREDIT', amount: 0n },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns existing transaction when idempotencyKey already exists', async () => {
    const existing = { id: 'tx-1', reference: 'REF-EXISTING', amount: 100000n };
    mockPrismaService.db.orm.public.LedgerTransaction.where.mockReturnValue({
      first: jest.fn().mockResolvedValue(existing),
    });

    const result = await service.recordTransaction({
      userId: 'user-1',
      reference: 'REF-NEW',
      idempotencyKey: 'idem-123',
      type: 'SALARY_PAY_IN',
      status: 'SUCCESS',
      amount: 100000n,
      description: 'Duplicate pay-in',
      entries: [
        { accountType: 'EXTERNAL_SYSTEM', accountId: 'SYSTEM', direction: 'DEBIT', amount: 100000n },
        { accountType: 'SALARY_ACCOUNT', accountId: 'sal-1', direction: 'CREDIT', amount: 100000n },
      ],
    });

    expect(result).toBe(existing);
    expect(mockPrismaService.db.transaction).not.toHaveBeenCalled();
  });

  it('records balanced double-entry postings in integer minor units', async () => {
    mockPrismaService.db.orm.public.LedgerTransaction.where.mockReturnValue({
      first: jest.fn().mockResolvedValue(null),
    });
    mockTx.orm.public.LedgerTransaction.create.mockResolvedValue({
      id: 'tx-new',
      reference: 'REF-OK',
      amount: 250000n,
    });
    mockTx.orm.public.LedgerEntry.create.mockResolvedValue({});

    const result = await service.recordTransaction({
      userId: 'user-1',
      reference: 'REF-OK',
      idempotencyKey: 'idem-ok',
      type: 'WALLET_TO_SALARY',
      status: 'SUCCESS',
      amount: 250000n,
      description: 'Balanced posting',
      entries: [
        { accountType: 'WALLET', accountId: 'wal-1', direction: 'DEBIT', amount: 250000n },
        { accountType: 'SALARY_ACCOUNT', accountId: 'sal-1', direction: 'CREDIT', amount: 250000n },
      ],
    });

    expect(result.id).toBe('tx-new');
    expect(mockTx.orm.public.LedgerEntry.create).toHaveBeenCalledTimes(2);
  });
});