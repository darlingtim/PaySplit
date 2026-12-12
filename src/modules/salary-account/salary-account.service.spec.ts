import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { PAYMENT_PROVIDER } from '../payments/ports/payment-provider.interface';
import { SalaryAccountService } from './salary-account.service';

describe('SalaryAccountService', () => {
  let service: SalaryAccountService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SalaryAccountService,
        { provide: PrismaService, useValue: { db: { orm: { public: {} } } } },
        { provide: LedgerService, useValue: { getAccountBalance: jest.fn() } },
        { provide: PAYMENT_PROVIDER, useValue: { provisionVirtualAccount: jest.fn() } },
      ],
    }).compile();

    service = module.get<SalaryAccountService>(SalaryAccountService);
  });

  describe('computeNextExpectedDate', () => {
    it('clamps day 31 to Feb 28 in a non-leap year', () => {
      const ref = new Date('2026-02-01T00:00:00.000Z');
      expect(service.computeNextExpectedDate(31, ref)).toBe('2026-02-28');
    });

    it('clamps day 31 to Feb 29 in a leap year', () => {
      const ref = new Date('2024-02-01T00:00:00.000Z');
      expect(service.computeNextExpectedDate(31, ref)).toBe('2024-02-29');
    });

    it('clamps day 31 to Apr 30 in a 30-day month', () => {
      const ref = new Date('2026-04-05T00:00:00.000Z');
      expect(service.computeNextExpectedDate(31, ref)).toBe('2026-04-30');
    });

    it('rolls over to next month when expected day has already passed', () => {
      const ref = new Date('2026-03-26T00:00:00.000Z');
      expect(service.computeNextExpectedDate(25, ref)).toBe('2026-04-25');
    });
  });
});