import { Global, Module } from '@nestjs/common';
import { BUSINESS_METRICS } from './business-metrics.interface';
import { MetricsController } from './metrics.controller';
import { MetricsService } from './metrics.service';

@Global()
@Module({
  controllers: [MetricsController],
  providers: [
    MetricsService,
    {
      provide: BUSINESS_METRICS,
      useExisting: MetricsService,
    },
  ],
  exports: [MetricsService, BUSINESS_METRICS],
})
export class ObservabilityModule {}
