import {
  Controller,
  Get,
  Headers,
  NotFoundException,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { MetricsService } from './metrics.service';

@Controller('metrics')
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get()
  async scrape(
    @Headers('authorization') authorization: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<string> {
    if (!this.metrics.isMetricsEnabled()) {
      throw new NotFoundException();
    }

    const token = this.metrics.getMetricsAuthToken();
    if (token && authorization !== `Bearer ${token}`) {
      throw new UnauthorizedException('Invalid metrics credentials');
    }

    reply.header('Content-Type', this.metrics.contentType);
    reply.header('Cache-Control', 'no-store');
    return this.metrics.metrics();
  }
}
