import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import * as Sentry from '@sentry/nestjs';
import { AppModule } from './app.module';
import { AppLogger } from './common/logger/app-logger.service';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { EnvConfig } from './common/config/env.schema';

async function bootstrap() {
  // bufferLogs: true holds startup logs until our PII-redacting AppLogger is attached
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const configService = app.get(ConfigService<EnvConfig, true>);
  const logger = app.get(AppLogger);

  const sentryDsn = configService.get('SENTRY_DSN', { infer: true });
  const nodeEnv = configService.get('NODE_ENV', { infer: true });
  const port = configService.get('PORT', { infer: true });

  if (sentryDsn) {
    Sentry.init({
      dsn: sentryDsn,
      environment: nodeEnv,
      tracesSampleRate: nodeEnv === 'production' ? 0.1 : 1.0,
    });
  }

  app.useLogger(logger);
  app.useGlobalFilters(new AllExceptionsFilter(logger));

  await app.listen(port);
  logger.log(`PaySplit API listening on port ${port} (${nodeEnv})`, 'Bootstrap');
}

void bootstrap();