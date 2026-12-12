import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { PAYMENT_PROVIDER } from '../payments/ports/payment-provider.interface';
import { BeneficiariesService } from './beneficiaries.service';

describe('BeneficiariesService', () => {
  let service: BeneficiariesService;
  let mockPrismaService: {
    db: { orm: { public: { Beneficiary: { where: jest.Mock; create: jest.Mock } } } };
  };
  let mockPaymentProvider: {
    resolveAccount: jest.Mock;
    createTransferRecipient: jest.Mock;
  };

  beforeEach(async () => {
    mockPrismaService = {
      db: {
        orm: {
          public: {
            Beneficiary: { where: jest.fn(), create: jest.fn() },
          },
        },
      },
    };

    mockPaymentProvider = {
      resolveAccount: jest.fn(),
      createTransferRecipient: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BeneficiariesService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: PAYMENT_PROVIDER, useValue: mockPaymentProvider },
      ],
    }).compile();

    service = module.get<BeneficiariesService>(BeneficiariesService);
    jest.clearAllMocks();
  });

  it('masks account number in response when creating a beneficiary', async () => {
    mockPaymentProvider.resolveAccount.mockResolvedValue({
      accountNumber: '0123456789',
      accountName: 'ADA OKAFOR',
      bankCode: '058',
    });
    mockPaymentProvider.createTransferRecipient.mockResolvedValue('RCP_123');
    mockPrismaService.db.orm.public.Beneficiary.create.mockResolvedValue({
      id: 'ben-1',
      name: 'Mom',
      category: 'FAMILY',
      bankName: 'GTBank',
      bankCode: '058',
      accountNumber: '0123456789',
      accountName: 'ADA OKAFOR',
      narration: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.create('user-1', {
      name: 'Mom',
      category: 'FAMILY',
      bankName: 'GTBank',
      bankCode: '058',
      accountNumber: '0123456789',
    });

    expect(result.maskedAccountNumber).toBe('******6789');
    expect((result as Record<string, unknown>).accountNumber).toBeUndefined();
  });

  it('soft-deletes beneficiary to preserve historical transactions', async () => {
    const updateMock = jest.fn().mockResolvedValue({});
    const deleteMock = jest.fn();

    mockPrismaService.db.orm.public.Beneficiary.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({ id: 'ben-1', userId: 'user-1', isDeleted: false }),
      update: updateMock,
      delete: deleteMock,
    });

    const result = await service.remove('user-1', 'ben-1');

    expect(result).toEqual({ deleted: true, id: 'ben-1' });
    expect(updateMock).toHaveBeenCalledWith({ isDeleted: true });
    expect(deleteMock).not.toHaveBeenCalled();
  });
});