import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { KycApprovedGuard } from './kyc-approved.guard';

describe('KycApprovedGuard', () => {
  let guard: KycApprovedGuard;
  let mockPrismaService: {
    db: { orm: { public: { KycRecord: { where: jest.Mock } } } };
  };

  beforeEach(() => {
    mockPrismaService = {
      db: {
        orm: {
          public: {
            KycRecord: { where: jest.fn() },
          },
        },
      },
    };
    guard = new KycApprovedGuard(mockPrismaService as unknown as PrismaService);
  });

  const createMockContext = (userId?: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: userId ? { userId } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  it('rejects unauthenticated requests with ForbiddenException', async () => {
    await expect(guard.canActivate(createMockContext())).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects users without an approved KYC record with ForbiddenException', async () => {
    mockPrismaService.db.orm.public.KycRecord.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({ status: 'PENDING_REVIEW' }),
    });

    await expect(guard.canActivate(createMockContext('user-1'))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows users with APPROVED KYC status', async () => {
    mockPrismaService.db.orm.public.KycRecord.where.mockReturnValue({
      first: jest.fn().mockResolvedValue({ status: 'APPROVED' }),
    });

    await expect(guard.canActivate(createMockContext('user-1'))).resolves.toBe(
      true,
    );
  });
});