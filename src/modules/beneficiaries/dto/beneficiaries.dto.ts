import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export const BENEFICIARY_CATEGORIES = [
  'FAMILY',
  'PERSONAL',
  'RENT',
  'UTILITIES',
  'EDUCATION',
  'BILLS',
  'OTHER',
] as const;

export type BeneficiaryCategoryType = (typeof BENEFICIARY_CATEGORIES)[number];

export class ResolveAccountDto {
  @ApiProperty({ example: '0123456789' })
  @IsString()
  @Matches(/^\d{10}$/, { message: 'Account number must be 10 digits.' })
  accountNumber!: string;

  @ApiProperty({ example: '058' })
  @IsString()
  @IsNotEmpty()
  bankCode!: string;
}

export class CreateBeneficiaryDto {
  @ApiProperty({ example: 'Mom' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: BENEFICIARY_CATEGORIES, example: 'FAMILY' })
  @IsIn(BENEFICIARY_CATEGORIES)
  category!: BeneficiaryCategoryType;

  @ApiProperty({ example: 'Guaranty Trust Bank' })
  @IsString()
  @IsNotEmpty()
  bankName!: string;

  @ApiProperty({ example: '058' })
  @IsString()
  @IsNotEmpty()
  bankCode!: string;

  @ApiProperty({ example: '0123456789' })
  @IsString()
  @Matches(/^\d{10}$/, { message: 'Account number must be 10 digits.' })
  accountNumber!: string;

  @ApiPropertyOptional({ example: 'Monthly family support' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  narration?: string;
}

export class UpdateBeneficiaryDto {
  @ApiPropertyOptional({ example: 'Mother' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: BENEFICIARY_CATEGORIES })
  @IsOptional()
  @IsIn(BENEFICIARY_CATEGORIES)
  category?: BeneficiaryCategoryType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bankName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bankCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\d{10}$/)
  accountNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(140)
  narration?: string;
}