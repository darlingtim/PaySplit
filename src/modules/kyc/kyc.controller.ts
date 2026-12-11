import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SubmitLivenessDto, VerifyCodeDto, VerifyIdentityDto } from './dto/kyc.dto';
import { KycService } from './kyc.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: 'USER' | 'ADMIN' };
}

@ApiTags('KYC')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('kyc')
export class KycController {
  constructor(private readonly kycService: KycService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get normalized KYC and liveness status' })
  getStatus(@Req() req: AuthenticatedRequest) {
    return this.kycService.getStatus(req.user.userId);
  }

  @Post('verify-identity')
  @ApiOperation({ summary: 'Submit regional identity (Nigeria: BVN or NIN)' })
  verifyIdentity(@Req() req: AuthenticatedRequest, @Body() dto: VerifyIdentityDto) {
    return this.kycService.verifyIdentity(req.user.userId, dto, req.ip);
  }

  @Post('verify-code')
  @ApiOperation({ summary: 'Submit provider verification code when required' })
  verifyCode(@Req() req: AuthenticatedRequest, @Body() dto: VerifyCodeDto) {
    return this.kycService.verifyCode(req.user.userId, dto);
  }

  @Post('liveness')
  @ApiOperation({ summary: 'Submit liveness check to complete KYC' })
  submitLiveness(@Req() req: AuthenticatedRequest, @Body() dto: SubmitLivenessDto) {
    return this.kycService.submitLiveness(req.user.userId, dto, req.ip);
  }
}