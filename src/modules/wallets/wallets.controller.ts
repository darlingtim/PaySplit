import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { KycApprovedGuard } from '../kyc/guards/kyc-approved.guard';
import { CreateWalletDto, MoveToSalaryDto, UpdateWalletDto } from './dto/wallets.dto';
import { WalletsService } from './wallets.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: 'USER' | 'ADMIN' };
}

@ApiTags('Wallets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('wallets')
export class WalletsController {
  constructor(private readonly walletsService: WalletsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a categorized Wallet (zero starting balance)' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateWalletDto) {
    return this.walletsService.create(req.user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List user Wallets with ledger-derived balances' })
  findAll(@Req() req: AuthenticatedRequest) {
    return this.walletsService.findAll(req.user.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get Wallet detail view, target progress, and recent activity' })
  findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.walletsService.findOne(req.user.userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update Wallet details or optional target amount' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateWalletDto,
  ) {
    return this.walletsService.update(req.user.userId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete Wallet (blocked if balance > 0 or pending transactions exist)' })
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.walletsService.remove(req.user.userId, id);
  }

  @Post(':id/move-to-salary')
  @UseGuards(KycApprovedGuard)
  @ApiOperation({ summary: 'Move eligible funds from Wallet back to Salary Account (KYC required)' })
  moveToSalary(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: MoveToSalaryDto,
  ) {
    return this.walletsService.moveToSalary(req.user.userId, id, dto, req.ip);
  }
}