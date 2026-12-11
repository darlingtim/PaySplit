import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import { EnvConfig } from '../common/config/env.schema';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json';

@Injectable()
export class PrismaService {
  public readonly db;

  constructor(configService: ConfigService<EnvConfig, true>) {
    this.db = postgres({
      contract: contractFromJson<Contract>(contractJson),
      url: configService.get('DATABASE_URL', { infer: true }),
    });
  }
}