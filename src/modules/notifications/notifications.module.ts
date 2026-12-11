// src/modules/notifications/notifications.module.ts
import { Module } from '@nestjs/common';
import { AppLogger } from '../../common/logger/app-logger.service';
import { EmailService } from './email.service';

@Module({
  providers: [EmailService, AppLogger],
  exports: [EmailService],
})
export class NotificationsModule {}