import { ConfigService } from '@nestjs/config';
import { MetricsService } from './metrics.service';

describe('MetricsService', () => {
  let metrics: MetricsService;

  beforeEach(() => {
    metrics = new MetricsService({
      get: () => true,
    } as unknown as ConfigService);
  });

  afterEach(() => {
    metrics.onModuleDestroy();
  });

  it('exposes runtime, HTTP, database, and business metric names', async () => {
    const output = await metrics.metrics();

    expect(output).toContain('http_requests_total');
    expect(output).toContain('http_request_duration_seconds');
    expect(output).toContain('http_active_requests');
    expect(output).toContain('nodejs_eventloop_lag_seconds');
    expect(output).toContain('nodejs_gc_duration_seconds');
    expect(output).toContain('db_pool_waiting_requests');
    expect(output).toContain('db_query_duration_seconds');
    expect(output).toContain('booking_success_total');
    expect(output).toContain('inventory_consistency_violation_total');
  });

  it('does not put high-cardinality identifiers in HTTP labels', async () => {
    metrics.observeHttpRequest('POST', '/api/bookings/:id', 201, 0.042);
    const output = await metrics.metrics();

    expect(output).toContain('route="/api/bookings/:id"');
    expect(output).not.toContain('idempotencyKey');
    expect(output).not.toContain('bookingId');
  });

  it('tracks active requests in both directions', async () => {
    metrics.requestStarted('GET');
    let output = await metrics.metrics();
    expect(output).toContain('http_active_requests{method="GET"} 1');

    metrics.requestFinished('GET');
    output = await metrics.metrics();
    expect(output).toContain('http_active_requests{method="GET"} 0');
  });

  it('derives pool utilization without exceeding one', async () => {
    metrics.updatePoolMetrics(25, 5, 3, 10);
    const output = await metrics.metrics();
    expect(output).toContain('db_pool_total_connections 25');
    expect(output).toContain('db_pool_waiting_requests 3');
    expect(output).toContain('db_pool_utilization_ratio 1');
  });
});
