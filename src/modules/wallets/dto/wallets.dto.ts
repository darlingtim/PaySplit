import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export const WALLET_CATEGORIES = [
  'SAVINGS',
  'EMERGENCY',
  'RENT',
  'BILLS',
  'EDUCATION',
  'TRAVEL',
  'INVESTMENT',
  'OTHER',
] as const;

export type WalletCategoryType = (typeof WALLET_CATEGORIES)[number];

export class CreateWalletDto {
  @ApiProperty({ example: 'House Rent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: WALLET_CATEGORIES, example: 'RENT' })
  @IsIn(WALLET_CATEGORIES)
  category!: WalletCategoryType;

  @ApiPropertyOptional({ example: 150000000, description: 'Optional target in integer minor units (kobo)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  targetAmountMinor?: number;

  @ApiPropertyOptional({ example: 'Annual apartment rent savings' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string;
}

export class UpdateWalletDto {
  @ApiPropertyOptional({ example: 'Emergency Fund' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: WALLET_CATEGORIES })
  @IsOptional()
  @IsIn(WALLET_CATEGORIES)
  category?: WalletCategoryType;

  @ApiPropertyOptional({ example: 200000000, nullable: true, description: 'Set null to remove target' })
  @IsOptional()
  @IsInt()
  @Min(1)
  targetAmountMinor?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string;
}

export class MoveToSalaryDto {
  @ApiProperty({ example: 5000000, description: 'Amount to move in integer minor units (kobo)' })
  @IsInt()
  @Min(1)
  amountMinor!: number;

  @ApiPropertyOptional({ example: 'move-wallet-2026-12-11-001' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}