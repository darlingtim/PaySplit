import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class KycApprovedGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ user?: { userId: string } }>();
    const userId = req.user?.userId;
    if (!userId) {
      throw new ForbiddenException('Authentication required.');
    }

    const kyc = await this.prisma.db.orm.public.KycRecord.where({ userId }).first();
    if (!kyc || kyc.status !== 'APPROVED') {
      throw new ForbiddenException(
        'KYC verification must be APPROVED before performing this financial action.',
      );
    }

    return true;
  }
}