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
import {
  CreateBeneficiaryDto,
  ResolveAccountDto,
  UpdateBeneficiaryDto,
} from './dto/beneficiaries.dto';
import { BeneficiariesService } from './beneficiaries.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: 'USER' | 'ADMIN' };
}

@ApiTags('Beneficiaries')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('beneficiaries')
export class BeneficiariesController {
  constructor(private readonly beneficiariesService: BeneficiariesService) {}

  @Get('banks')
  @ApiOperation({ summary: 'List supported Nigerian banks for beneficiary setup' })
  listBanks() {
    return this.beneficiariesService.listBanks();
  }

  @Post('resolve-account')
  @ApiOperation({ summary: 'Resolve bank account name via payment provider' })
  resolveAccount(@Body() dto: ResolveAccountDto) {
    return this.beneficiariesService.resolveAccount(dto);
  }

  @Post()
  @ApiOperation({ summary: 'Save a new Beneficiary (does not initiate a transfer)' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateBeneficiaryDto) {
    return this.beneficiariesService.create(req.user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List saved Beneficiaries (account numbers masked)' })
  findAll(@Req() req: AuthenticatedRequest) {
    return this.beneficiariesService.findAll(req.user.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get Beneficiary detail view' })
  findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.beneficiariesService.findOne(req.user.userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update Beneficiary (revalidates if bank/account changes)' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateBeneficiaryDto,
  ) {
    return this.beneficiariesService.update(req.user.userId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove Beneficiary (preserves historical transactions)' })
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.beneficiariesService.remove(req.user.userId, id);
  }
}