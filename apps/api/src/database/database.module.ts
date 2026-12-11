import { Global, Inject, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { Pool, type PoolConfig, type QueryResult, type QueryResultRow } from 'pg';
import { MetricsService } from '../observability/metrics.service';

export const PG_POOL = Symbol('PG_POOL');

const poolProvider = {
  provide: PG_POOL,
  inject: [ConfigService, PinoLogger],
  useFactory: (config: ConfigService, logger: PinoLogger): Pool => {
    logger.setContext('PostgreSQLPool');
    const poolConfig: PoolConfig = {
      connectionString: config.getOrThrow<string>('database.url'),
      max: config.getOrThrow<number>('database.poolMax'),
      connectionTimeoutMillis: config.getOrThrow<number>('database.connectionTimeoutMs'),
      idleTimeoutMillis: config.getOrThrow<number>('database.idleTimeoutMs'),
      application_name: 'techkraft-booking-api',
      options: [
        `-c statement_timeout=${config.getOrThrow<number>('database.statementTimeoutMs')}`,
        `-c lock_timeout=${config.getOrThrow<number>('database.lockTimeoutMs')}`,
      ].join(' '),
      allowExitOnIdle: false,
    };

    const pool = new Pool(poolConfig);
    pool.on('error', (error) => {
      logger.error({ err: error }, 'Unexpected error from an idle PostgreSQL client');
    });
    return pool;
  },
};

/**
 * Infrastructure wrapper around the PostgreSQL pool.
 *
 * The booking transaction, isolation level, locking, retries, and idempotency policy
 * are intentionally not implemented here. The pool and raw client are exported so the
 * human implementation can build its transaction boundary explicitly.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private poolMetricsTimer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(PG_POOL) readonly pool: Pool,
    private readonly metrics: MetricsService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.refreshPoolMetrics();
    const intervalMs = this.config.getOrThrow<number>('database.poolMetricsIntervalMs');
    this.poolMetricsTimer = setInterval(() => this.refreshPoolMetrics(), intervalMs);
    this.poolMetricsTimer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.poolMetricsTimer) clearInterval(this.poolMetricsTimer);
    this.poolMetricsTimer = null;
    await this.pool.end();
  }

  refreshPoolMetrics(): void {
    const max = this.config.getOrThrow<number>('database.poolMax');
    this.metrics.updatePoolMetrics(
      this.pool.totalCount,
      this.pool.idleCount,
      this.pool.waitingCount,
      max,
    );
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    operation: string,
    text: string,
    values: readonly unknown[] = [],
  ): Promise<QueryResult<T>> {
    const start = process.hrtime.bigint();
    try {
      return await this.pool.query<T>(text, values as unknown[]);
    } finally {
      const durationSeconds = Number(process.hrtime.bigint() - start) / 1e9;
      this.metrics.observeDatabaseQuery(operation, durationSeconds);
    }
  }

  async check(): Promise<void> {
    await this.query('healthcheck', 'SELECT 1');
  }
}

@Global()
@Module({
  providers: [poolProvider, DatabaseService],
  exports: [DatabaseService, PG_POOL],
})
export class DatabaseModule {}
