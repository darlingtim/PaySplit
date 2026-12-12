import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateExpectedSalaryDateDto {
  @ApiProperty({ example: 25, minimum: 1, maximum: 31 })
  @IsInt()
  @Min(1)
  @Max(31)
  expectedSalaryDay!: number;
}