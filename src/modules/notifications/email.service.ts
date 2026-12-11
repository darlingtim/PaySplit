import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { EnvConfig } from '../../common/config/env.schema';
import { AppLogger } from '../../common/logger/app-logger.service';

@Injectable()
export class EmailService {
  private readonly resend: Resend;
  private readonly from: string;
  private readonly frontendUrl?: string;

  constructor(
    configService: ConfigService<EnvConfig, true>,
    private readonly logger: AppLogger,
  ) {
    this.resend = new Resend(configService.get('RESEND_API_KEY', { infer: true }));
    this.from = configService.get('EMAIL_FROM', { infer: true });
    this.frontendUrl = configService.get('FRONTEND_URL', { infer: true });
  }

  async sendVerificationEmail(to: string, firstName: string, codeOrToken: string): Promise<void> {
    const linkLine = this.frontendUrl
      ? `<p>Or click <a href="${this.frontendUrl}/verify-email?token=${encodeURIComponent(codeOrToken)}">here</a> to verify.</p>`
      : '';

    const { error } = await this.resend.emails.send({
      from: this.from,
      to,
      subject: 'Verify your PaySplit email address',
      html: `<p>Hi ${firstName},</p><p>Use this verification code in the PaySplit API/app: <strong>${codeOrToken}</strong></p>${linkLine}<p>This code expires in 24 hours.</p>`,
    });

    if (error) {
      this.logger.error({ msg: 'Resend verification email failed', error }, undefined, 'EmailService');
    }
  }

  async sendPasswordResetEmail(to: string, firstName: string, codeOrToken: string): Promise<void> {
    const linkLine = this.frontendUrl
      ? `<p>Or click <a href="${this.frontendUrl}/reset-password?token=${encodeURIComponent(codeOrToken)}">here</a> to reset your password.</p>`
      : '';

    const { error } = await this.resend.emails.send({
      from: this.from,
      to,
      subject: 'Reset your PaySplit password',
      html: `<p>Hi ${firstName},</p><p>Use this password reset code: <strong>${codeOrToken}</strong></p>${linkLine}<p>This code expires in 30 minutes.</p>`,
    });

    if (error) {
      this.logger.error({ msg: 'Resend password reset email failed', error }, undefined, 'EmailService');
    }
  }
}