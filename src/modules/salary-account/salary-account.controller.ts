import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { KycApprovedGuard } from '../kyc/guards/kyc-approved.guard';
import { UpdateExpectedSalaryDateDto } from './dto/salary-account.dto';
import { SalaryAccountService } from './salary-account.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: 'USER' | 'ADMIN' };
}

@ApiTags('Salary Account')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('salary-account')
export class SalaryAccountController {
  constructor(private readonly salaryAccountService: SalaryAccountService) {}

  @Post('provision')
  @UseGuards(KycApprovedGuard)
  @ApiOperation({ summary: 'Provision dedicated virtual salary collection account (KYC required)' })
  provision(@Req() req: AuthenticatedRequest) {
    return this.salaryAccountService.provision(req.user.userId, req.ip);
  }

  @Get()
  @ApiOperation({ summary: 'Get salary account details, ledger balance, and expected salary date' })
  getAccount(@Req() req: AuthenticatedRequest) {
    return this.salaryAccountService.getAccount(req.user.userId);
  }

  @Patch('expected-date')
  @ApiOperation({ summary: 'Set or update expected monthly salary day (1-31)' })
  updateExpectedDate(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateExpectedSalaryDateDto,
  ) {
    return this.salaryAccountService.updateExpectedDate(req.user.userId, dto);
  }
}