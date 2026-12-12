import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { KycApprovedGuard } from '../kyc/guards/kyc-approved.guard';
import { RunNowDto } from './dto/splits.dto';
import { SplitsService } from './splits.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: 'USER' | 'ADMIN' };
}

@ApiTags('Splits')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('splits')
export class SplitsController {
  constructor(private readonly splitsService: SplitsService) {}

  @Post('run-now/preview')
  @UseGuards(KycApprovedGuard)
  @ApiOperation({ summary: 'Preview manual Run Now allocations against available salary' })
  previewRunNow(@Req() req: AuthenticatedRequest) {
    return this.splitsService.previewRunNow(req.user.userId);
  }

  @Post('run-now')
  @UseGuards(KycApprovedGuard)
  @ApiOperation({ summary: 'Execute manual Run Now split on available unallocated salary' })
  executeRunNow(@Req() req: AuthenticatedRequest, @Body() dto: RunNowDto) {
    return this.splitsService.executeRunNow(req.user.userId, dto.idempotencyKey);
  }

  @Get('history')
  @ApiOperation({ summary: 'List split execution history' })
  getHistory(@Req() req: AuthenticatedRequest) {
    return this.splitsService.getHistory(req.user.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get split execution breakdown with per-rule outcomes' })
  getExecutionDetail(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.splitsService.getExecutionDetail(req.user.userId, id);
  }
}