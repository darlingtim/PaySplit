import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService, PostJournalInput } from './ledger.service';

describe('LedgerService', () => {
  let service: LedgerService;
  let mockTx: {
    orm: {
      public: {
        JournalTransaction: {
          where: jest.Mock;
          create: jest.Mock;
        };
        LedgerEntry: {
          create: jest.Mock;
        };
      };
    };
  };
  let mockPrismaService: {
    db: {
      transaction: jest.Mock;
      orm: {
        public: {
          LedgerEntry: {
            where: jest.Mock;
          };
        };
      };
    };
  };

  beforeEach(async () => {
    mockTx = {
      orm: {
        public: {
          JournalTransaction: {
            where: jest.fn(),
            create: jest.fn(),
          },
          LedgerEntry: {
            create: jest.fn(),
          },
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
            LedgerEntry: {
              where: jest.fn(),
            },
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
  });

  describe('validateBalancedLines', () => {
    it('passes for a balanced multi-line posting in NGN', () => {
      expect(() =>
        service.validateBalancedLines(
          [
            {
              accountId: 'acc-salary',
              direction: 'DEBIT',
              amountMinor: 100_000n,
              currency: 'NGN',
            },
            {
              accountId: 'acc-rent-wallet',
              direction: 'CREDIT',
              amountMinor: 60_000n,
              currency: 'NGN',
            },
            {
              accountId: 'acc-savings-wallet',
              direction: 'CREDIT',
              amountMinor: 40_000n,
              currency: 'NGN',
            },
          ],
          'NGN',
        ),
      ).not.toThrow();
    });

    it('rejects fewer than 2 posting lines', () => {
      expect(() =>
        service.validateBalancedLines(
          [
            {
              accountId: 'acc-1',
              direction: 'CREDIT',
              amountMinor: 50_000n,
              currency: 'NGN',
            },
          ],
          'NGN',
        ),
      ).toThrow(BadRequestException);
    });

    it('rejects unbalanced debits and credits', () => {
      expect(() =>
        service.validateBalancedLines(
          [
            {
              accountId: 'acc-1',
              direction: 'DEBIT',
              amountMinor: 50_000n,
              currency: 'NGN',
            },
            {
              accountId: 'acc-2',
              direction: 'CREDIT',
              amountMinor: 49_999n,
              currency: 'NGN',
            },
          ],
          'NGN',
        ),
      ).toThrow(BadRequestException);
    });

    it('rejects zero or negative amounts', () => {
      expect(() =>
        service.validateBalancedLines(
          [
            {
              accountId: 'acc-1',
              direction: 'DEBIT',
              amountMinor: 0n,
              currency: 'NGN',
            },
            {
              accountId: 'acc-2',
              direction: 'CREDIT',
              amountMinor: 0n,
              currency: 'NGN',
            },
          ],
          'NGN',
        ),
      ).toThrow(BadRequestException);

      expect(() =>
        service.validateBalancedLines(
          [
            {
              accountId: 'acc-1',
              direction: 'DEBIT',
              amountMinor: -100n,
              currency: 'NGN',
            },
            {
              accountId: 'acc-2',
              direction: 'CREDIT',
              amountMinor: -100n,
              currency: 'NGN',
            },
          ],
          'NGN',
        ),
      ).toThrow(BadRequestException);
    });

    it('rejects currency mismatches', () => {
      expect(() =>
        service.validateBalancedLines(
          [
            {
              accountId: 'acc-1',
              direction: 'DEBIT',
              amountMinor: 10_000n,
              currency: 'NGN',
            },
            {
              accountId: 'acc-2',
              direction: 'CREDIT',
              amountMinor: 10_000n,
              currency: 'USD',
            },
          ],
          'NGN',
        ),
      ).toThrow(BadRequestException);
    });
  });

  describe('postTransaction', () => {
    const validInput: PostJournalInput = {
      reference: 'PAY-2026-001',
      idempotencyKey: 'idem-salary-001',
      type: 'SALARY_RECEIPT',
      currency: 'NGN',
      description: 'Monthly salary credit',
      lines: [
        {
          accountId: 'acc-external',
          direction: 'DEBIT',
          amountMinor: 500_000n,
          currency: 'NGN',
        },
        {
          accountId: 'acc-salary',
          direction: 'CREDIT',
          amountMinor: 500_000n,
          currency: 'NGN',
        },
      ],
    };

    it('returns the existing transaction without creating duplicates when idempotencyKey already exists', async () => {
      const existingTx = {
        id: 'tx-existing',
        idempotencyKey: 'idem-salary-001',
        entries: [{ id: 'e1' }, { id: 'e2' }],
      };

      mockTx.orm.public.JournalTransaction.where.mockReturnValue({
        include: jest.fn().mockReturnValue({
          first: jest.fn().mockResolvedValue(existingTx),
        }),
      });

      const result = await service.postTransaction(validInput);

      expect(result).toEqual(existingTx);
      expect(mockTx.orm.public.JournalTransaction.create).not.toHaveBeenCalled();
      expect(mockTx.orm.public.LedgerEntry.create).not.toHaveBeenCalled();
    });

    it('creates a new JournalTransaction and all LedgerEntry rows inside a DB transaction', async () => {
      const createdTx = { id: 'tx-new', reference: 'PAY-2026-001' };
      const fullTx = { ...createdTx, entries: [{ id: 'e1' }, { id: 'e2' }] };

      const firstLookupMock = jest.fn().mockResolvedValue(null);
      const reloadMock = jest.fn().mockResolvedValue(fullTx);

      mockTx.orm.public.JournalTransaction.where
        .mockReturnValueOnce({
          include: jest.fn().mockReturnValue({ first: firstLookupMock }),
        })
        .mockReturnValueOnce({
          include: jest.fn().mockReturnValue({ first: reloadMock }),
        });

      mockTx.orm.public.JournalTransaction.create.mockResolvedValue(createdTx);
      mockTx.orm.public.LedgerEntry.create.mockResolvedValue({});

      const result = await service.postTransaction(validInput);

      expect(mockTx.orm.public.JournalTransaction.create).toHaveBeenCalledTimes(1);
      expect(mockTx.orm.public.LedgerEntry.create).toHaveBeenCalledTimes(2);
      expect(result).toEqual(fullTx);
    });
  });

  describe('reverseTransaction', () => {
    it('throws NotFoundException when original transaction does not exist', async () => {
      mockTx.orm.public.JournalTransaction.where.mockReturnValue({
        include: jest.fn().mockReturnValue({
          first: jest.fn().mockResolvedValue(null),
        }),
      });

      await expect(
        service.reverseTransaction('missing-id', 'idem-rev-1', 'Transfer failed'),
      ).rejects.toThrow(NotFoundException);
    });

    it('posts opposite DEBIT/CREDIT entries and marks original as REVERSED', async () => {
      const original = {
        id: 'tx-1',
        reference: 'PAY-001',
        currency: 'NGN',
        status: 'COMPLETED',
        entries: [
          { accountId: 'acc-1', direction: 'DEBIT', amountMinor: 25_000n, currency: 'NGN' },
          { accountId: 'acc-2', direction: 'CREDIT', amountMinor: 25_000n, currency: 'NGN' },
        ],
      };
      const reversal = { id: 'tx-rev-1', reference: 'REV-PAY-001' };
      const updateMock = jest.fn().mockResolvedValue({});

      mockTx.orm.public.JournalTransaction.where
        // 1. Check existing reversal by idempotencyKey
        .mockReturnValueOnce({
          include: jest.fn().mockReturnValue({
            first: jest.fn().mockResolvedValue(null),
          }),
        })
        // 2. Load original transaction
        .mockReturnValueOnce({
          include: jest.fn().mockReturnValue({
            first: jest.fn().mockResolvedValue(original),
          }),
        })
        // 3. Update original status to REVERSED
        .mockReturnValueOnce({
          update: updateMock,
        })
        // 4. Reload reversal with entries
        .mockReturnValueOnce({
          include: jest.fn().mockReturnValue({
            first: jest.fn().mockResolvedValue({ ...reversal, entries: [] }),
          }),
        });

      mockTx.orm.public.JournalTransaction.create.mockResolvedValue(reversal);
      mockTx.orm.public.LedgerEntry.create.mockResolvedValue({});

      await service.reverseTransaction('tx-1', 'idem-rev-1', 'Bank rejected');

      expect(mockTx.orm.public.LedgerEntry.create).toHaveBeenNthCalledWith(1, {
        journalTransactionId: 'tx-rev-1',
        accountId: 'acc-1',
        direction: 'CREDIT',
        amountMinor: 25_000n,
        currency: 'NGN',
      });
      expect(mockTx.orm.public.LedgerEntry.create).toHaveBeenNthCalledWith(2, {
        journalTransactionId: 'tx-rev-1',
        accountId: 'acc-2',
        direction: 'DEBIT',
        amountMinor: 25_000n,
        currency: 'NGN',
      });
      expect(updateMock).toHaveBeenCalledWith({ status: 'REVERSED' });
    });
  });

  describe('getAccountBalance', () => {
    it('computes SUM(CREDIT) - SUM(DEBIT) for COMPLETED and PENDING entries only', async () => {
      mockPrismaService.db.orm.public.LedgerEntry.where.mockReturnValue({
        include: jest.fn().mockReturnValue({
          all: jest.fn().mockResolvedValue([
            { direction: 'CREDIT', amountMinor: 100_000n, journalTransaction: { status: 'COMPLETED' } },
            { direction: 'DEBIT', amountMinor: 30_000n, journalTransaction: { status: 'PENDING' } },
            { direction: 'DEBIT', amountMinor: 50_000n, journalTransaction: { status: 'FAILED' } },
            { direction: 'CREDIT', amountMinor: 20_000n, journalTransaction: { status: 'REVERSED' } },
          ]),
        }),
      });

      const balance = await service.getAccountBalance('acc-salary');
      expect(balance).toBe(70_000n);
    });
  });
});