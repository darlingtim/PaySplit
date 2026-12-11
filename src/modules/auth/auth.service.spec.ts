import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../notifications/email.service';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let mockTx: {
    orm: {
      public: {
        User: { create: jest.Mock; where: jest.Mock };
        EmailVerificationToken: { create: jest.Mock; where: jest.Mock };
        PasswordResetToken: { where: jest.Mock };
        AuditLog: { create: jest.Mock };
      };
    };
  };
  let mockPrismaService: {
    db: {
      transaction: jest.Mock;
      orm: {
        public: {
          User: { where: jest.Mock };
          EmailVerificationToken: { where: jest.Mock; create: jest.Mock };
          PasswordResetToken: { where: jest.Mock; create: jest.Mock };
          AuditLog: { create: jest.Mock };
        };
      };
    };
  };
  let mockJwtService: { signAsync: jest.Mock };
  let mockEmailService: {
    sendVerificationEmail: jest.Mock;
    sendPasswordResetEmail: jest.Mock;
  };

  beforeEach(async () => {
    mockTx = {
      orm: {
        public: {
          User: { create: jest.fn(), where: jest.fn() },
          EmailVerificationToken: { create: jest.fn(), where: jest.fn() },
          PasswordResetToken: { where: jest.fn() },
          AuditLog: { create: jest.fn() },
        },
      },
    };

    mockPrismaService = {
      db: {
        transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
          cb(mockTx),
        ),
        orm: {
          public: {
            User: { where: jest.fn() },
            EmailVerificationToken: { where: jest.fn(), create: jest.fn() },
            PasswordResetToken: { where: jest.fn(), create: jest.fn() },
            AuditLog: { create: jest.fn() },
          },
        },
      },
    };

    mockJwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };

    mockEmailService = {
      sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
      sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  describe('register', () => {
    const validDto = {
      firstName: 'Ada',
      lastName: 'Okafor',
      email: 'ada@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    };

    it('throws BadRequestException when passwords do not match', async () => {
      await expect(
        service.register({ ...validDto, confirmPassword: 'Different123' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException when email already exists', async () => {
      mockPrismaService.db.orm.public.User.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({ id: 'user-1', email: 'ada@example.com' }),
      });

      await expect(service.register(validDto)).rejects.toThrow(ConflictException);
      expect(mockEmailService.sendVerificationEmail).not.toHaveBeenCalled();
    });

    it('creates user, stores hashed verification token, and sends verification email', async () => {
      mockPrismaService.db.orm.public.User.where.mockReturnValue({
        first: jest.fn().mockResolvedValue(null),
      });
      mockTx.orm.public.User.create.mockResolvedValue({
        id: 'user-new',
        firstName: 'Ada',
        lastName: 'Okafor',
        email: 'ada@example.com',
        emailVerified: false,
      });
      mockTx.orm.public.EmailVerificationToken.create.mockResolvedValue({});

      const result = await service.register(validDto);

      expect(mockTx.orm.public.User.create).toHaveBeenCalledTimes(1);
      expect(mockTx.orm.public.EmailVerificationToken.create).toHaveBeenCalledTimes(1);
      expect(mockEmailService.sendVerificationEmail).toHaveBeenCalledWith(
        'ada@example.com',
        'Ada',
        expect.any(String),
      );
      expect(result.user.emailVerified).toBe(false);
    });
  });

  describe('verifyEmail', () => {
    it('rejects an invalid or missing verification token', async () => {
      mockPrismaService.db.orm.public.EmailVerificationToken.where.mockReturnValue({
        first: jest.fn().mockResolvedValue(null),
      });

      await expect(service.verifyEmail({ token: '000000' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects an expired verification token without verifying the user', async () => {
      mockPrismaService.db.orm.public.EmailVerificationToken.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'tok-1',
          userId: 'user-1',
          usedAt: null,
          expiresAt: new Date(Date.now() - 60_000),
        }),
      });

      await expect(service.verifyEmail({ token: '123456' })).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPrismaService.db.transaction).not.toHaveBeenCalled();
    });

    it('marks token used and sets emailVerified = true for a valid token', async () => {
      const tokenUpdate = jest.fn().mockResolvedValue({});
      const userUpdate = jest.fn().mockResolvedValue({});

      mockPrismaService.db.orm.public.EmailVerificationToken.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'tok-1',
          userId: 'user-1',
          usedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      });
      mockTx.orm.public.EmailVerificationToken.where.mockReturnValue({
        update: tokenUpdate,
      });
      mockTx.orm.public.User.where.mockReturnValue({
        update: userUpdate,
      });

      const result = await service.verifyEmail({ token: '123456' });

      expect(tokenUpdate).toHaveBeenCalledWith({ usedAt: expect.any(Date) });
      expect(userUpdate).toHaveBeenCalledWith({ emailVerified: true });
      expect(result.verified).toBe(true);
    });
  });

  describe('login', () => {
    it('blocks unverified users with ForbiddenException', async () => {
      mockPrismaService.db.orm.public.User.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'ada@example.com',
          passwordHash: 'hashed-password',
          role: 'USER',
          emailVerified: false,
        }),
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(
        service.login({ email: 'ada@example.com', password: 'Password123' }, '127.0.0.1'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    });

    it('rejects wrong password with UnauthorizedException', async () => {
      mockPrismaService.db.orm.public.User.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'ada@example.com',
          passwordHash: 'hashed-password',
          role: 'USER',
          emailVerified: true,
        }),
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'ada@example.com', password: 'WrongPassword' }, '127.0.0.1'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('issues JWT and writes AuditLog for verified user with valid credentials', async () => {
      mockPrismaService.db.orm.public.User.where.mockReturnValue({
        first: jest.fn().mockResolvedValue({
          id: 'user-1',
          firstName: 'Ada',
          lastName: 'Okafor',
          email: 'ada@example.com',
          passwordHash: 'hashed-password',
          role: 'USER',
          emailVerified: true,
        }),
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockPrismaService.db.orm.public.AuditLog.create.mockResolvedValue({});

      const result = await service.login(
        { email: 'ada@example.com', password: 'Password123' },
        '127.0.0.1',
      );

      expect(result.accessToken).toBe('signed-jwt-token');
      expect(mockPrismaService.db.orm.public.AuditLog.create).toHaveBeenCalledWith({
        actorId: 'user-1',
        action: 'USER_LOGIN',
        resource: 'User:user-1',
        ipAddress: '127.0.0.1',
      });
    });
  });
});