import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateSplitRuleDto {
  @ApiProperty({ example: 'House Rent Savings' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: ['WALLET', 'BENEFICIARY'], example: 'WALLET' })
  @IsIn(['WALLET', 'BENEFICIARY'])
  destinationType!: 'WALLET' | 'BENEFICIARY';

  @ApiProperty({ description: 'Wallet ID or Beneficiary ID' })
  @IsUUID()
  destinationId!: string;

  @ApiProperty({ enum: ['FIXED', 'PERCENTAGE'], example: 'PERCENTAGE' })
  @IsIn(['FIXED', 'PERCENTAGE'])
  allocationMethod!: 'FIXED' | 'PERCENTAGE';

  @ApiProperty({
    example: 1500,
    description: 'Integer minor units (kobo) for FIXED, or basis points (1..10000, e.g. 1500 = 15%) for PERCENTAGE',
  })
  @IsInt()
  @Min(1)
  allocationValue!: number;

  @ApiProperty({ example: 1, minimum: 1, maximum: 10 })
  @IsInt()
  @Min(1)
  @Max(10)
  priority!: number;
}

export class UpdateSplitRuleDto {
  @ApiPropertyOptional({ example: 'Updated Rent Rule' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: ['FIXED', 'PERCENTAGE'] })
  @IsOptional()
  @IsIn(['FIXED', 'PERCENTAGE'])
  allocationMethod?: 'FIXED' | 'PERCENTAGE';

  @ApiPropertyOptional({ example: 2000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  allocationValue?: number;

  @ApiPropertyOptional({ example: 2, minimum: 1, maximum: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  priority?: number;
}