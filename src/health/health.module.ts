import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  async check() {
    // In Issue #2 (Prisma/Supabase), we'll inject PrismaService and run `SELECT 1` here.
    const dbHealthy = true;

    if (!dbHealthy) {
      throw new ServiceUnavailableException({ status: 'error', db: 'down' });
    }

    return {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}