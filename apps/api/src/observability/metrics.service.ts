import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  collectDefaultMetrics,
  Counter,
  Gauge,
  Histogram,
  Registry,
} from 'prom-client';
import type { BusinessMetrics, BookingFailureReason } from './business-metrics.interface';

/**
 * Metrics registry for infrastructure and runtime signals.
 *
 * HTTP route labels use Fastify's route template (for example /api/bookings/:id), not
 * the raw URL. This keeps cardinality bounded and avoids leaking identifiers.
 *
 * Business counters are registered here but are deliberately not incremented by
 * AI-owned code. See business-metrics.interface.ts.
 */
@Injectable()
export class MetricsService implements BusinessMetrics, OnModuleDestroy {
  readonly registry = new Registry();

  private readonly httpRequests: Counter<'method' | 'route' | 'status_code'>;
  private readonly httpResponses: Counter<'status_code'>;
  private readonly httpDuration: Histogram<'method' | 'route' | 'status_code'>;
  private readonly activeRequests: Gauge<'method'>;
  private readonly dbQueryDuration: Histogram<'operation'>;
  private readonly poolTotal: Gauge;
  private readonly poolIdle: Gauge;
  private readonly poolWaiting: Gauge;
  private readonly poolMax: Gauge;
  private readonly poolUtilization: Gauge;
  private readonly bookingSuccess: Counter;
  private readonly bookingFailure: Counter<'reason'>;
  private readonly inventoryConflicts: Counter;
  private readonly paymentFailures: Counter;
  private readonly idempotencyHits: Counter;
  private readonly transactionRetries: Counter;
  private readonly inventoryConsistencyViolations: Counter;

  constructor(private readonly config: ConfigService) {
    collectDefaultMetrics({ register: this.registry });

    this.httpRequests = new Counter({
      name: 'http_requests_total',
      help: 'Total HTTP requests by method, route template, and status code.',
      labelNames: ['method', 'route', 'status_code'],
      registers: [this.registry],
    });

    this.httpResponses = new Counter({
      name: 'http_response_status_total',
      help: 'Total HTTP responses by status code.',
      labelNames: ['status_code'],
      registers: [this.registry],
    });

    this.httpDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds.',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });

    this.activeRequests = new Gauge({
      name: 'http_active_requests',
      help: 'HTTP requests currently in flight.',
      labelNames: ['method'],
      registers: [this.registry],
    });

    this.dbQueryDuration = new Histogram({
      name: 'db_query_duration_seconds',
      help: 'Database query duration in seconds by low-cardinality operation name.',
      labelNames: ['operation'],
      buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [this.registry],
    });

    this.poolTotal = new Gauge({
      name: 'db_pool_total_connections',
      help: 'Total PostgreSQL pool connections, including idle and in-use.',
      registers: [this.registry],
    });
    this.poolIdle = new Gauge({
      name: 'db_pool_idle_connections',
      help: 'Idle PostgreSQL pool connections.',
      registers: [this.registry],
    });
    this.poolWaiting = new Gauge({
      name: 'db_pool_waiting_requests',
      help: 'Requests waiting for a PostgreSQL pool connection.',
      registers: [this.registry],
    });
    this.poolMax = new Gauge({
      name: 'db_pool_max_connections',
      help: 'Configured maximum PostgreSQL pool connections.',
      registers: [this.registry],
    });
    this.poolUtilization = new Gauge({
      name: 'db_pool_utilization_ratio',
      help: 'Ratio of total PostgreSQL pool connections to the configured maximum.',
      registers: [this.registry],
    });

    this.bookingSuccess = new Counter({
      name: 'booking_success_total',
      help: 'Successful bookings recorded by the human-owned booking transaction.',
      registers: [this.registry],
    });
    this.bookingFailure = new Counter({
      name: 'booking_failure_total',
      help: 'Failed bookings recorded by the human-owned booking transaction.',
      labelNames: ['reason'],
      registers: [this.registry],
    });
    this.inventoryConflicts = new Counter({
      name: 'inventory_conflict_total',
      help: 'Inventory conflicts recorded at the booking transaction boundary.',
      registers: [this.registry],
    });
    this.paymentFailures = new Counter({
      name: 'payment_failure_total',
      help: 'Payment failures recorded at the booking transaction boundary.',
      registers: [this.registry],
    });
    this.idempotencyHits = new Counter({
      name: 'idempotency_hit_total',
      help: 'Idempotency hits recorded at the booking transaction boundary.',
      registers: [this.registry],
    });
    this.transactionRetries = new Counter({
      name: 'transaction_retry_total',
      help: 'Transaction retries recorded by the human-owned booking transaction.',
      registers: [this.registry],
    });
    this.inventoryConsistencyViolations = new Counter({
      name: 'inventory_consistency_violation_total',
      help: 'Inventory consistency violations recorded by the human-owned transaction.',
      registers: [this.registry],
    });
  }

  onModuleDestroy(): void {
    this.registry.clear();
  }

  get contentType(): string {
    return this.registry.contentType;
  }

  async metrics(): Promise<string> {
    return this.registry.metrics();
  }

  isMetricsEnabled(): boolean {
    return this.config.get<boolean>('app.metrics.enabled') ?? true;
  }

  getMetricsAuthToken(): string {
    return this.config.get<string>('app.metrics.authToken') ?? '';
  }

  observeHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    durationSeconds: number,
  ): void {
    const status = String(statusCode);
    this.httpRequests.inc({ method, route, status_code: status });
    this.httpResponses.inc({ status_code: status });
    this.httpDuration.observe({ method, route, status_code: status }, durationSeconds);
  }

  requestStarted(method: string): void {
    this.activeRequests.inc({ method });
  }

  requestFinished(method: string): void {
    this.activeRequests.dec({ method });
  }

  observeDatabaseQuery(operation: string, durationSeconds: number): void {
    this.dbQueryDuration.observe({ operation }, durationSeconds);
  }

  updatePoolMetrics(total: number, idle: number, waiting: number, max: number): void {
    this.poolTotal.set(total);
    this.poolIdle.set(idle);
    this.poolWaiting.set(waiting);
    this.poolMax.set(max);
    this.poolUtilization.set(max > 0 ? Math.min(total / max, 1) : 0);
  }

  // BusinessMetrics implementation. These methods exist for the human-owned
  // transaction boundary; no AI-owned code calls them.
  recordBookingSuccess(): void {
    this.bookingSuccess.inc();
  }

  recordBookingFailure(reason: BookingFailureReason): void {
    this.bookingFailure.inc({ reason });
  }

  recordInventoryConflict(): void {
    this.inventoryConflicts.inc();
  }

  recordPaymentFailure(): void {
    this.paymentFailures.inc();
  }

  recordIdempotencyHit(): void {
    this.idempotencyHits.inc();
  }

  recordTransactionRetry(): void {
    this.transactionRetries.inc();
  }

  recordInventoryConsistencyViolation(): void {
    this.inventoryConsistencyViolations.inc();
  }
}
