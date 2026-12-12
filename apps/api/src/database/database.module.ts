import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { Pool } from 'pg';
import { DataSource } from 'typeorm';
import { MetricsService } from '../observability/metrics.service';

/**
 * Infrastructure wrapper around the TypeORM DataSource.
 *
 * The booking transaction, isolation level, locking, retries, and idempotency policy
 * are intentionally not implemented here. The initialized DataSource is exported so the
 * human implementation can create its own transaction boundary with a QueryRunner.
 *
 * TypeORM owns the PostgreSQL pool. Pool gauges are read from the pg driver's master pool
 * because TypeORM does not expose pool counters publicly.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private poolMetricsTimer: NodeJS.Timeout | null = null;

  constructor(
    @InjectDataSource() readonly dataSource: DataSource,
    private readonly metrics: MetricsService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.refreshPoolMetrics();
    const intervalMs = this.config.getOrThrow<number>('database.poolMetricsIntervalMs');
    this.poolMetricsTimer = setInterval(() => this.refreshPoolMetrics(), intervalMs);
    this.poolMetricsTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.poolMetricsTimer) clearInterval(this.poolMetricsTimer);
    this.poolMetricsTimer = null;
  }

  refreshPoolMetrics(): void {
    const pool = this.getPool();
    if (!pool) return;

    const max = this.config.getOrThrow<number>('database.poolMax');
    this.metrics.updatePoolMetrics(pool.totalCount, pool.idleCount, pool.waitingCount, max);
  }

  async query<T = unknown>(
    operation: string,
    text: string,
    values: readonly unknown[] = [],
  ): Promise<T> {
    const start = process.hrtime.bigint();
    try {
      return await this.dataSource.query<T>(text, values as unknown[]);
    } finally {
      const durationSeconds = Number(process.hrtime.bigint() - start) / 1e9;
      this.metrics.observeDatabaseQuery(operation, durationSeconds);
    }
  }

  async check(): Promise<void> {
    await this.query('healthcheck', 'SELECT 1');
  }

  private getPool(): Pool | null {
    if (this.dataSource.options.type !== 'postgres') return null;
    const master = (this.dataSource.driver as { master?: unknown }).master;
    return master instanceof Pool ? master : null;
  }
}

@Global()
@Module({
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
