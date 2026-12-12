import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PAYMENT_PROVIDER,
  type PaymentProvider,
} from '../payments/ports/payment-provider.interface';
import {
  CreateBeneficiaryDto,
  ResolveAccountDto,
  UpdateBeneficiaryDto,
} from './dto/beneficiaries.dto';

@Injectable()
export class BeneficiariesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER) private readonly paymentProvider: PaymentProvider,
  ) {}

  private maskAccountNumber(accountNumber: string): string {
    if (accountNumber.length <= 4) return '****';
    return `${'*'.repeat(accountNumber.length - 4)}${accountNumber.slice(-4)}`;
  }

  private toResponse(b: {
    id: string;
    name: string;
    category: string;
    bankName: string;
    bankCode: string;
    accountNumber: string;
    accountName: string;
    narration: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: b.id,
      name: b.name,
      category: b.category,
      bankName: b.bankName,
      bankCode: b.bankCode,
      maskedAccountNumber: this.maskAccountNumber(b.accountNumber),
      accountName: b.accountName,
      narration: b.narration,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    };
  }

  listBanks() {
    return this.paymentProvider.listBanks('nigeria');
  }

  resolveAccount(dto: ResolveAccountDto) {
    return this.paymentProvider.resolveAccount(dto.accountNumber, dto.bankCode);
  }

  async create(userId: string, dto: CreateBeneficiaryDto) {
    const resolved = await this.paymentProvider.resolveAccount(
      dto.accountNumber,
      dto.bankCode,
    );

    const recipientCode = await this.paymentProvider.createTransferRecipient({
      name: resolved.accountName,
      accountNumber: dto.accountNumber,
      bankCode: dto.bankCode,
      currency: 'NGN',
    });

    const created = await this.prisma.db.orm.public.Beneficiary.create({
      userId,
      name: dto.name.trim(),
      category: dto.category,
      bankName: dto.bankName.trim(),
      bankCode: dto.bankCode,
      accountNumber: dto.accountNumber,
      accountName: resolved.accountName,
      recipientCode,
      narration: dto.narration?.trim() ?? null,
    });

    return this.toResponse(created);
  }

  async findAll(userId: string) {
    const rows = await this.prisma.db.orm.public.Beneficiary.where({
      userId,
      isDeleted: false,
    }).all();

    return rows.map((b) => this.toResponse(b));
  }

  async findOne(userId: string, id: string) {
    const beneficiary = await this.prisma.db.orm.public.Beneficiary.where({
      id,
      userId,
      isDeleted: false,
    }).first();

    if (!beneficiary) throw new NotFoundException('Beneficiary not found.');
    return this.toResponse(beneficiary);
  }

  async update(userId: string, id: string, dto: UpdateBeneficiaryDto) {
    const existing = await this.prisma.db.orm.public.Beneficiary.where({
      id,
      userId,
      isDeleted: false,
    }).first();

    if (!existing) throw new NotFoundException('Beneficiary not found.');

    const bankCode = dto.bankCode ?? existing.bankCode;
    const accountNumber = dto.accountNumber ?? existing.accountNumber;
    const bankDetailsChanged =
      bankCode !== existing.bankCode || accountNumber !== existing.accountNumber;

    let accountName = existing.accountName;
    let recipientCode = existing.recipientCode;

    if (bankDetailsChanged) {
      const resolved = await this.paymentProvider.resolveAccount(accountNumber, bankCode);
      accountName = resolved.accountName;
      recipientCode = await this.paymentProvider.createTransferRecipient({
        name: accountName,
        accountNumber,
        bankCode,
        currency: 'NGN',
      });
    }

    const updated = await this.prisma.db.orm.public.Beneficiary.where({
      id: existing.id,
    }).update({
      name: dto.name?.trim() ?? existing.name,
      category: dto.category ?? existing.category,
      bankName: dto.bankName?.trim() ?? existing.bankName,
      bankCode,
      accountNumber,
      accountName,
      recipientCode,
      narration: dto.narration !== undefined ? dto.narration.trim() : existing.narration,
    });

    if (!updated) throw new NotFoundException('Beneficiary not found.');
    return this.toResponse(updated);
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.db.orm.public.Beneficiary.where({
      id,
      userId,
      isDeleted: false,
    }).first();

    if (!existing) throw new NotFoundException('Beneficiary not found.');

    // Soft-delete so historical transactions and split records remain intact
    await this.prisma.db.orm.public.Beneficiary.where({ id: existing.id }).update({
      isDeleted: true,
    });

    return { deleted: true, id };
  }
}
