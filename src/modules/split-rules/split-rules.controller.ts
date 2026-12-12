import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { KycApprovedGuard } from '../kyc/guards/kyc-approved.guard';
import { CreateSplitRuleDto, UpdateSplitRuleDto } from './dto/split-rules.dto';
import { SplitRulesService } from './split-rules.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: 'USER' | 'ADMIN' };
}

@ApiTags('Split Rules')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('split-rules')
export class SplitRulesController {
  constructor(private readonly splitRulesService: SplitRulesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a split rule in DRAFT (one rule per destination)' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateSplitRuleDto) {
    return this.splitRulesService.create(req.user.userId, dto, req.ip);
  }

  @Get()
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'ACTIVE', 'PAUSED'] })
  @ApiOperation({ summary: 'List split rules ordered by priority (1..10)' })
  findAll(
    @Req() req: AuthenticatedRequest,
    @Query('status') status?: 'DRAFT' | 'ACTIVE' | 'PAUSED',
  ) {
    return this.splitRulesService.findAll(req.user.userId, status);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get split rule details' })
  findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.splitRulesService.findOne(req.user.userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update split rule name, allocation, or priority' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateSplitRuleDto,
  ) {
    return this.splitRulesService.update(req.user.userId, id, dto, req.ip);
  }

  @Patch(':id/activate')
  @UseGuards(KycApprovedGuard)
  @ApiOperation({ summary: 'Activate a draft split rule (KYC required)' })
  activate(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.splitRulesService.setStatus(req.user.userId, id, 'ACTIVE', req.ip);
  }

  @Patch(':id/pause')
  @ApiOperation({ summary: 'Pause an active split rule' })
  pause(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.splitRulesService.setStatus(req.user.userId, id, 'PAUSED', req.ip);
  }

  @Patch(':id/resume')
  @UseGuards(KycApprovedGuard)
  @ApiOperation({ summary: 'Resume a paused split rule (KYC required)' })
  resume(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.splitRulesService.setStatus(req.user.userId, id, 'ACTIVE', req.ip);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete split rule (preserves historical split executions)' })
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.splitRulesService.remove(req.user.userId, id, req.ip);
  }
}