import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.module';

@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get('live')
  live(): Record<string, unknown> {
    return {
      status: 'ok',
      check: 'liveness',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async ready(): Promise<Record<string, unknown>> {
    try {
      await this.database.check();
      return {
        status: 'ok',
        check: 'readiness',
        checks: { database: 'up' },
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        check: 'readiness',
        checks: { database: 'down' },
        timestamp: new Date().toISOString(),
      });
    }
  }
}
