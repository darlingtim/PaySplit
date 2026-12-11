import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../notifications/email.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResendVerificationDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';

const BCRYPT_ROUNDS = 12;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private generateCode(): string {
    // 6-digit numeric code for easy API / mobile / Swagger testing
    return crypto.randomInt(100000, 999999).toString();
  }

  async register(dto: RegisterDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match.');
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.db.orm.public.User
      .where({ email })
      .first();

    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const rawCode = this.generateCode();
    const tokenHash = this.hashToken(rawCode);
    const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);

    const user = await this.prisma.db.transaction(async (tx) => {
      const createdUser = await tx.orm.public.User.create({
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        email,
        passwordHash,
        role: 'USER',
        emailVerified: false,
      });

      await tx.orm.public.EmailVerificationToken.create({
        userId: createdUser.id,
        tokenHash,
        expiresAt,
      });

      return createdUser;
    });

    await this.emailService.sendVerificationEmail(user.email, user.firstName, rawCode);

    return {
      message: 'Registration successful. Please check your email for your verification code.',
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        emailVerified: user.emailVerified,
      },
    };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const tokenHash = this.hashToken(dto.token.trim());
    const record = await this.prisma.db.orm.public.EmailVerificationToken
      .where({ tokenHash })
      .first();

    if (!record || record.usedAt !== null || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired verification token.');
    }

    await this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.EmailVerificationToken
        .where({ id: record.id })
        .update({ usedAt: new Date() });

      await tx.orm.public.User
        .where({ id: record.userId })
        .update({ emailVerified: true });
    });

    return { message: 'Email verified successfully.', verified: true };
  }

  async resendVerification(dto: ResendVerificationDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.db.orm.public.User.where({ email }).first();

    // Return a generic message so callers cannot enumerate registered emails
    if (!user || user.emailVerified) {
      return {
        message: 'If an unverified account exists for this email, a new verification code has been sent.',
      };
    }

    const rawCode = this.generateCode();
    const tokenHash = this.hashToken(rawCode);
    const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);

    await this.prisma.db.orm.public.EmailVerificationToken.create({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    await this.emailService.sendVerificationEmail(user.email, user.firstName, rawCode);

    return {
      message: 'If an unverified account exists for this email, a new verification code has been sent.',
    };
  }

  async login(dto: LoginDto, ipAddress?: string) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.db.orm.public.User.where({ email }).first();

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.emailVerified) {
      throw new ForbiddenException(
        'Please verify your email address before signing in.',
      );
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    await this.prisma.db.orm.public.AuditLog.create({
      actorId: user.id,
      action: 'USER_LOGIN',
      resource: `User:${user.id}`,
      ipAddress: ipAddress ?? null,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
      },
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.db.orm.public.User.where({ email }).first();

    if (user) {
      const rawCode = this.generateCode();
      const tokenHash = this.hashToken(rawCode);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await this.prisma.db.orm.public.PasswordResetToken.create({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      await this.emailService.sendPasswordResetEmail(user.email, user.firstName, rawCode);
    }

    return {
      message: 'If an account exists for this email, a password reset code has been sent.',
    };
  }

  async resetPassword(dto: ResetPasswordDto, ipAddress?: string) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match.');
    }

    const tokenHash = this.hashToken(dto.token.trim());
    const record = await this.prisma.db.orm.public.PasswordResetToken
      .where({ tokenHash })
      .first();

    if (!record || record.usedAt !== null || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.PasswordResetToken
        .where({ id: record.id })
        .update({ usedAt: new Date() });

      await tx.orm.public.User
        .where({ id: record.userId })
        .update({ passwordHash });

      await tx.orm.public.AuditLog.create({
        actorId: record.userId,
        action: 'PASSWORD_RESET',
        resource: `User:${record.userId}`,
        ipAddress: ipAddress ?? null,
      });
    });

    return { message: 'Password reset successfully. You can now log in with your new password.' };
  }
}