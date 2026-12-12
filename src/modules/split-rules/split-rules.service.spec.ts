import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { SplitRulesService } from './split-rules.service';

describe('SplitRulesService', () => {
  let service: SplitRulesService;
  let mockPrismaService: {
    db: {
      orm: {
        public: {
          Wallet: { where: jest.Mock };
          Beneficiary: { where: jest.Mock };
          SplitRule: { where: jest.Mock; create: jest.Mock };
          AuditLog: { create: jest.Mock };
        };
      };
    };
  };

  beforeEach(async () => {
    mockPrismaService = {
      db: {
        orm: {
          public: {
            Wallet: { where: jest.fn() },
            Beneficiary: { where: jest.fn() },
            SplitRule: { where: jest.fn(), create: jest.fn() },
            AuditLog: { create: jest.fn() },
          },
        },
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SplitRulesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<SplitRulesService>(SplitRulesService);
    jest.clearAllMocks();
  });

  it('rejects percentage allocation above 100% (10000 basis points)', async () => {
    await expect(
      service.create('user-1', {
        name: 'Over 100%',
        destinationType: 'WALLET',
        destinationId: 'wal-1',
        allocationMethod: 'PERCENTAGE',
        allocationValue: 10001,
        priority: 1,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects creating a second split rule for the same Wallet', async () => {
    mockPrismaService.db.orm.public.Wallet.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({ id: 'wal-1', userId: 'user-1' }),
    });
    mockPrismaService.db.orm.public.SplitRule.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({ id: 'rule-existing', walletId: 'wal-1' }),
    });

    await expect(
      service.create('user-1', {
        name: 'Duplicate Wallet Rule',
        destinationType: 'WALLET',
        destinationId: 'wal-1',
        allocationMethod: 'FIXED',
        allocationValue: 50000,
        priority: 1,
      }),
    ).rejects.toThrow(ConflictException);

    expect(mockPrismaService.db.orm.public.SplitRule.create).not.toHaveBeenCalled();
  });

  it('rejects creating a second split rule for the same Beneficiary', async () => {
    mockPrismaService.db.orm.public.Beneficiary.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({
        id: 'ben-1',
        userId: 'user-1',
        isDeleted: false,
      }),
    });
    mockPrismaService.db.orm.public.SplitRule.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({
        id: 'rule-existing',
        beneficiaryId: 'ben-1',
      }),
    });

    await expect(
      service.create('user-1', {
        name: 'Duplicate Beneficiary Rule',
        destinationType: 'BENEFICIARY',
        destinationId: 'ben-1',
        allocationMethod: 'PERCENTAGE',
        allocationValue: 1000,
        priority: 2,
      }),
    ).rejects.toThrow(ConflictException);

    expect(mockPrismaService.db.orm.public.SplitRule.create).not.toHaveBeenCalled();
  });

  it('creates a new rule in DRAFT status when destination has no active rule', async () => {
    mockPrismaService.db.orm.public.Wallet.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({ id: 'wal-1', userId: 'user-1' }),
    });
    mockPrismaService.db.orm.public.SplitRule.where.mockReturnValue({
      first: jest.fn().mockResolvedValue(null),
    });
    mockPrismaService.db.orm.public.SplitRule.create.mockResolvedValue({
      id: 'rule-1',
      name: 'Rent Savings',
      destinationType: 'WALLET',
      walletId: 'wal-1',
      beneficiaryId: null,
      allocationMethod: 'PERCENTAGE',
      allocationValue: 2000n,
      priority: 1,
      status: 'DRAFT',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrismaService.db.orm.public.AuditLog.create.mockResolvedValue({});

    const result = await service.create('user-1', {
      name: 'Rent Savings',
      destinationType: 'WALLET',
      destinationId: 'wal-1',
      allocationMethod: 'PERCENTAGE',
      allocationValue: 2000,
      priority: 1,
    });

    expect(result.status).toBe('DRAFT');
    expect(result.destinationId).toBe('wal-1');
    expect(result.allocationValue).toBe(2000);
  });
});
