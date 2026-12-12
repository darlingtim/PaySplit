import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { WalletsService } from './wallets.service';

describe('WalletsService', () => {
  let service: WalletsService;
  let mockPrismaService: {
    db: {
      orm: {
        public: {
          Wallet: { where: jest.Mock };
          SalaryAccount: { where: jest.Mock };
          LedgerTransaction: { where: jest.Mock };
          AuditLog: { create: jest.Mock };
        };
      };
    };
  };
  let mockLedgerService: {
    getWalletTotals: jest.Mock;
    recordTransaction: jest.Mock;
  };

  beforeEach(async () => {
    mockPrismaService = {
      db: {
        orm: {
          public: {
            Wallet: { where: jest.fn() },
            SalaryAccount: { where: jest.fn() },
            LedgerTransaction: { where: jest.fn() },
            AuditLog: { create: jest.fn() },
          },
        },
      },
    };

    mockLedgerService = {
      getWalletTotals: jest.fn(),
      recordTransaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WalletsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: LedgerService, useValue: mockLedgerService },
      ],
    }).compile();

    service = module.get<WalletsService>(WalletsService);
    jest.clearAllMocks();
  });

  describe('remove', () => {
    it('blocks deletion when wallet has a non-zero balance', async () => {
      const deleteMock = jest.fn();
      mockPrismaService.db.orm.public.Wallet.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({ id: 'wal-1', userId: 'user-1' }),
        delete: deleteMock,
      });
      mockLedgerService.getWalletTotals.mockResolvedValue({
        available: 5000n,
        totalAllocated: 5000n,
        totalMovedToSalary: 0n,
        pendingOutgoing: 0n,
      });

      await expect(service.remove('user-1', 'wal-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(deleteMock).not.toHaveBeenCalled();
    });

    it('blocks deletion when wallet has pending outgoing transactions', async () => {
      const deleteMock = jest.fn();
      mockPrismaService.db.orm.public.Wallet.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({ id: 'wal-1', userId: 'user-1' }),
        delete: deleteMock,
      });
      mockLedgerService.getWalletTotals.mockResolvedValue({
        available: 0n,
        totalAllocated: 10000n,
        totalMovedToSalary: 0n,
        pendingOutgoing: 10000n,
      });

      await expect(service.remove('user-1', 'wal-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(deleteMock).not.toHaveBeenCalled();
    });
  });

  describe('moveToSalary', () => {
    it('rejects movement when amount exceeds available wallet balance', async () => {
      mockPrismaService.db.orm.public.Wallet.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'wal-1',
          userId: 'user-1',
          name: 'Rent',
          currency: 'NGN',
        }),
      });
      mockPrismaService.db.orm.public.SalaryAccount.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'sal-1',
          userId: 'user-1',
          status: 'ACTIVE',
        }),
      });
      mockPrismaService.db.orm.public.LedgerTransaction.where.mockReturnValue({
        first: jest.fn().mockResolvedValue(null),
      });
      mockLedgerService.getWalletTotals.mockResolvedValue({
        available: 2000n,
        totalAllocated: 2000n,
        totalMovedToSalary: 0n,
        pendingOutgoing: 0n,
      });

      await expect(
        service.moveToSalary('user-1', 'wal-1', {
          amountMinor: 5000,
          idempotencyKey: 'idem-over',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockLedgerService.recordTransaction).not.toHaveBeenCalled();
    });

    it('deduplicates repeated idempotency keys without posting twice', async () => {
      mockPrismaService.db.orm.public.Wallet.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'wal-1',
          userId: 'user-1',
          name: 'Rent',
          currency: 'NGN',
        }),
      });
      mockPrismaService.db.orm.public.SalaryAccount.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'sal-1',
          userId: 'user-1',
          status: 'ACTIVE',
        }),
      });
      mockPrismaService.db.orm.public.LedgerTransaction.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          reference: 'W2S-EXISTING',
          status: 'SUCCESS',
          amount: 5000n,
        }),
      });

      const result = await service.moveToSalary('user-1', 'wal-1', {
        amountMinor: 5000,
        idempotencyKey: 'idem-repeat',
      });

      expect(result.idempotentReplay).toBe(true);
      expect(result.reference).toBe('W2S-EXISTING');
      expect(mockLedgerService.recordTransaction).not.toHaveBeenCalled();
    });
  });
});