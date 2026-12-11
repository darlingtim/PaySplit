import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { KycRegionRouter } from './kyc-region.router';
import { KycService } from './kyc.service';

describe('KycService', () => {
  let service: KycService;
  let mockTx: {
    orm: {
      public: {
        KycRecord: { create: jest.Mock; where: jest.Mock };
        Notification: { create: jest.Mock };
        AuditLog: { create: jest.Mock };
      };
    };
  };
  let mockPrismaService: {
    db: {
      transaction: jest.Mock;
      orm: {
        public: {
          User: { where: jest.Mock };
          KycRecord: { where: jest.Mock };
        };
      };
    };
  };
  let mockProvider: {
    providerName: string;
    startKyc: jest.Mock;
    submitLiveness: jest.Mock;
  };
  let mockRegionRouter: { resolveProvider: jest.Mock };

  beforeEach(async () => {
    mockTx = {
      orm: {
        public: {
          KycRecord: { create: jest.fn(), where: jest.fn() },
          Notification: { create: jest.fn() },
          AuditLog: { create: jest.fn() },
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
            User: { where: jest.fn() },
            KycRecord: { where: jest.fn() },
          },
        },
      },
    };

    mockProvider = {
      providerName: 'DOJAH_NG',
      startKyc: jest.fn(),
      submitLiveness: jest.fn(),
    };

    mockRegionRouter = {
      resolveProvider: jest.fn().mockReturnValue(mockProvider),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KycService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: KycRegionRouter, useValue: mockRegionRouter },
      ],
    }).compile();

    service = module.get<KycService>(KycService);
    jest.clearAllMocks();
  });

  describe('verifyIdentity', () => {
    it('throws NotFoundException when user does not exist', async () => {
      mockPrismaService.db.orm.public.User.where.mockReturnValue({
        first: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.verifyIdentity('user-1', { method: 'BVN', identifier: '22222222222' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when profile country or phone is missing', async () => {
      mockPrismaService.db.orm.public.User.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'user-1',
          country: null,
          phoneNumber: null,
        }),
      });

      await expect(
        service.verifyIdentity('user-1', { method: 'BVN', identifier: '22222222222' }),
      ).rejects.toThrow(BadRequestException);
    });

    it.each(['BVN', 'NIN'] as const)(
      'accepts %s alone for Nigeria KYC, masks identifier, and keeps status IN_PROGRESS',
      async (method) => {
        mockPrismaService.db.orm.public.User.where.mockReturnValue({
          first: jest.fn().mockResolvedValue({
            id: 'user-1',
            firstName: 'Ada',
            lastName: 'Okafor',
            country: 'NG',
            phoneNumber: '+2348012345678',
          }),
        });
        mockPrismaService.db.orm.public.KycRecord.where.mockReturnValue({
          first: jest.fn().mockResolvedValue(null),
        });
        mockProvider.startKyc.mockResolvedValue({
          provider: 'DOJAH_NG',
          providerReference: 'dojah_ref_123',
          status: 'IN_PROGRESS',
          livenessStatus: 'NOT_STARTED',
          nextStep: 'COMPLETE_LIVENESS',
        });

        const result = await service.verifyIdentity(
          'user-1',
          { method, identifier: '12345678901' },
          '127.0.0.1',
        );

        expect(mockRegionRouter.resolveProvider).toHaveBeenCalledWith('NG');
        expect(mockProvider.startKyc).toHaveBeenCalledWith(
          expect.objectContaining({ method, identifier: '12345678901' }),
        );
        expect(result.maskedIdentifier).toBe('*******8901');
        expect(result.status).toBe('IN_PROGRESS');
        expect(mockTx.orm.public.KycRecord.create).toHaveBeenCalledTimes(1);
        expect(mockTx.orm.public.AuditLog.create).toHaveBeenCalledTimes(1);
      },
    );
  });

  describe('submitLiveness', () => {
    it('does not mark overall KYC APPROVED when liveness is still pending', async () => {
      const kycUpdate = jest.fn().mockResolvedValue({});
      mockPrismaService.db.orm.public.KycRecord.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'kyc-1',
          userId: 'user-1',
          country: 'NG',
          providerReference: 'dojah_ref_123',
        }),
      });
      mockTx.orm.public.KycRecord.where.mockReturnValue({ update: kycUpdate });
      mockProvider.submitLiveness.mockResolvedValue({
        provider: 'DOJAH_NG',
        providerReference: 'dojah_ref_123',
        status: 'APPROVED',
        livenessStatus: 'PENDING_REVIEW',
        nextStep: 'AWAIT_LIVENESS_REVIEW',
      });

      const result = await service.submitLiveness(
        'user-1',
        { selfieImage: 'base64-selfie' },
        '127.0.0.1',
      );

      expect(result.status).toBe('PENDING_REVIEW');
      expect(kycUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'PENDING_REVIEW',
          verifiedAt: null,
        }),
      );
    });

    it('marks overall KYC APPROVED only when liveness PASSED', async () => {
      const kycUpdate = jest.fn().mockResolvedValue({});
      mockPrismaService.db.orm.public.KycRecord.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'kyc-1',
          userId: 'user-1',
          country: 'NG',
          providerReference: 'dojah_ref_123',
        }),
      });
      mockTx.orm.public.KycRecord.where.mockReturnValue({ update: kycUpdate });
      mockProvider.submitLiveness.mockResolvedValue({
        provider: 'DOJAH_NG',
        providerReference: 'dojah_ref_123',
        status: 'APPROVED',
        livenessStatus: 'PASSED',
        nextStep: 'COMPLETE',
      });

      const result = await service.submitLiveness(
        'user-1',
        { selfieImage: 'base64-selfie' },
        '127.0.0.1',
      );

      expect(result.status).toBe('APPROVED');
      expect(kycUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'APPROVED',
          verifiedAt: expect.any(Date),
        }),
      );
      expect(mockTx.orm.public.Notification.create).toHaveBeenCalledTimes(1);
    });
  });
});