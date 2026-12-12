import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSplitRuleDto, UpdateSplitRuleDto } from './dto/split-rules.dto';

@Injectable()
export class SplitRulesService {
  constructor(private readonly prisma: PrismaService) {}

  private validateAllocation(method: 'FIXED' | 'PERCENTAGE', value: number): void {
    if (value <= 0) {
      throw new BadRequestException('Allocation value must be greater than zero.');
    }
    if (method === 'PERCENTAGE' && value > 10000) {
      throw new BadRequestException(
        'Percentage allocation cannot exceed 100% (10000 basis points).',
      );
    }
  }

  private toResponse(rule: {
    id: string;
    name: string;
    destinationType: string;
    walletId: string | null;
    beneficiaryId: string | null;
    allocationMethod: string;
    allocationValue: bigint;
    priority: number;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: rule.id,
      name: rule.name,
      destinationType: rule.destinationType,
      destinationId: rule.destinationType === 'WALLET' ? rule.walletId : rule.beneficiaryId,
      allocationMethod: rule.allocationMethod,
      allocationValue: Number(rule.allocationValue),
      priority: rule.priority,
      status: rule.status,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    };
  }

  async create(userId: string, dto: CreateSplitRuleDto, ipAddress?: string) {
    this.validateAllocation(dto.allocationMethod, dto.allocationValue);

    if (dto.destinationType === 'WALLET') {
      const wallet = await this.prisma.db.orm.public.Wallet.where({
        id: dto.destinationId,
        userId,
      }).first();
      if (!wallet) throw new NotFoundException('Wallet not found.');

      const existing = await this.prisma.db.orm.public.SplitRule.where({
        walletId: wallet.id,
        isDeleted: false,
      }).first();
      if (existing) {
        throw new ConflictException(
          `Wallet already has a split rule (${existing.id}). Reconfigure the existing rule instead.`,
        );
      }
    } else {
      const beneficiary = await this.prisma.db.orm.public.Beneficiary.where({
        id: dto.destinationId,
        userId,
        isDeleted: false,
      }).first();
      if (!beneficiary) throw new NotFoundException('Beneficiary not found.');

      const existing = await this.prisma.db.orm.public.SplitRule.where({
        beneficiaryId: beneficiary.id,
        isDeleted: false,
      }).first();
      if (existing) {
        throw new ConflictException(
          `Beneficiary already has a split rule (${existing.id}). Reconfigure the existing rule instead.`,
        );
      }
    }

    const created = await this.prisma.db.orm.public.SplitRule.create({
      userId,
      name: dto.name.trim(),
      destinationType: dto.destinationType,
      walletId: dto.destinationType === 'WALLET' ? dto.destinationId : null,
      beneficiaryId: dto.destinationType === 'BENEFICIARY' ? dto.destinationId : null,
      allocationMethod: dto.allocationMethod,
      allocationValue: BigInt(dto.allocationValue),
      priority: dto.priority,
      status: 'DRAFT',
    });

    await this.prisma.db.orm.public.AuditLog.create({
      actorId: userId,
      action: 'SPLIT_RULE_CREATED',
      resource: `SplitRule:${created.id}`,
      ipAddress: ipAddress ?? null,
    });

    return this.toResponse(created);
  }

  async findAll(userId: string, status?: 'DRAFT' | 'ACTIVE' | 'PAUSED') {
    const rows = await this.prisma.db.orm.public.SplitRule.where({
      userId,
      isDeleted: false,
      ...(status ? { status } : {}),
    }).all();

    return rows
      .sort((a, b) => a.priority - b.priority || a.createdAt.getTime() - b.createdAt.getTime())
      .map((r) => this.toResponse(r));
  }

  async findOne(userId: string, id: string) {
    const rule = await this.prisma.db.orm.public.SplitRule.where({
      id,
      userId,
      isDeleted: false,
    }).first();

    if (!rule) throw new NotFoundException('Split rule not found.');
    return this.toResponse(rule);
  }

  async update(userId: string, id: string, dto: UpdateSplitRuleDto, ipAddress?: string) {
    const existing = await this.prisma.db.orm.public.SplitRule.where({
      id,
      userId,
      isDeleted: false,
    }).first();

    if (!existing) throw new NotFoundException('Split rule not found.');

    const method = dto.allocationMethod ?? existing.allocationMethod;
    const value = dto.allocationValue ?? Number(existing.allocationValue);
    this.validateAllocation(method, value);

    const updated = await this.prisma.db.orm.public.SplitRule.where({
      id: existing.id,
    }).update({
      name: dto.name?.trim() ?? existing.name,
      allocationMethod: method,
      allocationValue: BigInt(value),
      priority: dto.priority ?? existing.priority,
    });

    await this.prisma.db.orm.public.AuditLog.create({
      actorId: userId,
      action: 'SPLIT_RULE_UPDATED',
      resource: `SplitRule:${existing.id}`,
      ipAddress: ipAddress ?? null,
    });

    if (!updated) throw new NotFoundException('Split rule not found.');
    return this.toResponse(updated);
  }

  async setStatus(
    userId: string,
    id: string,
    status: 'ACTIVE' | 'PAUSED',
    ipAddress?: string,
  ) {
    const existing = await this.prisma.db.orm.public.SplitRule.where({
      id,
      userId,
      isDeleted: false,
    }).first();

    if (!existing) throw new NotFoundException('Split rule not found.');

    const updated = await this.prisma.db.orm.public.SplitRule.where({
      id: existing.id,
    }).update({ status });

    await this.prisma.db.orm.public.AuditLog.create({
      actorId: userId,
      action: `SPLIT_RULE_${status}`,
      resource: `SplitRule:${existing.id}`,
      ipAddress: ipAddress ?? null,
    });

    if (!updated) throw new NotFoundException('Split rule not found.');
    return this.toResponse(updated);
  }

  async remove(userId: string, id: string, ipAddress?: string) {
    const existing = await this.prisma.db.orm.public.SplitRule.where({
      id,
      userId,
      isDeleted: false,
    }).first();

    if (!existing) throw new NotFoundException('Split rule not found.');

    // Clear destination FK so a new rule can be created later while preserving execution history
    await this.prisma.db.orm.public.SplitRule.where({ id: existing.id }).update({
      isDeleted: true,
      status: 'PAUSED',
      walletId: null,
      beneficiaryId: null,
    });

    await this.prisma.db.orm.public.AuditLog.create({
      actorId: userId,
      action: 'SPLIT_RULE_DELETED',
      resource: `SplitRule:${existing.id}`,
      ipAddress: ipAddress ?? null,
    });

    return { deleted: true, id };
  }
}