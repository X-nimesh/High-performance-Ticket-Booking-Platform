import { Global, Injectable, Module } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

/**
 * Small wrapper around the initialized TypeORM DataSource.
 *
 * The booking transaction, isolation level, locking, retries, and idempotency policy
 * remain human-owned.
 */
@Injectable()
export class DatabaseService {
  constructor(@InjectDataSource() readonly dataSource: DataSource) {}

  async query<T = unknown>(text: string, values: readonly unknown[] = []): Promise<T> {
    return this.dataSource.query<T>(text, values as unknown[]);
  }

  async check(): Promise<void> {
    await this.dataSource.query('SELECT 1');
  }
}

@Global()
@Module({
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
