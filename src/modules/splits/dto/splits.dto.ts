import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RunNowDto {
  @ApiPropertyOptional({ example: 'run-now-2026-12-12-001' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
