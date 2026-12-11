import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, Matches } from 'class-validator';

export class VerifyIdentityDto {
  @ApiProperty({ example: 'BVN', enum: ['BVN', 'NIN'] })
  @IsString()
  @IsIn(['BVN', 'NIN'])
  method!: 'BVN' | 'NIN';

  @ApiProperty({ example: '22222222222', description: '11-digit BVN or NIN' })
  @IsString()
  @Matches(/^\d{11}$/, { message: 'Identifier must be an 11-digit number.' })
  identifier!: string;
}

export class VerifyCodeDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  code!: string;
}

export class SubmitLivenessDto {
  @ApiProperty({ description: 'Base64-encoded selfie image or liveness session token' })
  @IsString()
  @IsNotEmpty()
  selfieImage!: string;
}