import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './common/config/env.schema';
import { AppLogger } from './common/logger/app-logger.service';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { DocsModule } from './docs/docs.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { KycModule } from './modules/kyc/kyc.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { SalaryAccountModule } from './modules/salary-account/salary-account.module';
import { BeneficiariesModule } from './modules/beneficiaries/beneficiaries.module';
import {WalletsModule} from './modules/wallets/wallets.module';
import { SplitsModule } from './modules/splits/splits.module';
import { SplitRulesModule } from './modules/split-rules/split-rules.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    HealthModule,
    PrismaModule,
    LedgerModule,
    DocsModule,
    AuthModule,
    UsersModule,
    NotificationsModule,
    KycModule,
    PaymentsModule,
    SalaryAccountModule,
    BeneficiariesModule,
    WalletsModule,
    SplitsModule,
    SplitRulesModule,
  ],
  providers: [AppLogger],
  exports: [AppLogger],
})
export class AppModule {}