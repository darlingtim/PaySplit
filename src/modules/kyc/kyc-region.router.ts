import { BadRequestException, Injectable } from '@nestjs/common';
import { NigeriaDojahAdapter } from './adapters/nigeria-dojah.adapter';
import { VerificationProvider } from './ports/verification-provider.interface';

@Injectable()
export class KycRegionRouter {
  constructor(private readonly nigeriaAdapter: NigeriaDojahAdapter) {}

  resolveProvider(country: string): VerificationProvider {
    const normalized = country.trim().toUpperCase();
    if (normalized === 'NG') {
      return this.nigeriaAdapter;
    }

    // International adapter can be registered here when international jurisdictions are enabled
    throw new BadRequestException(
      `KYC provider for country ${normalized} is not configured yet.`,
    );
  }
}