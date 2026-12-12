import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';

/**
 * Database settings shared by the Nest runtime and the TypeORM CLI.
 *
 * These are connection mechanics only. No inventory or booking entity is declared by
 * AI-owned code; the booking schema remains human-owned.
 */
export interface DatabaseSettings {
  readonly url: string;
  readonly poolMax: number;
  readonly connectionTimeoutMs: number;
  readonly idleTimeoutMs: number;
  readonly statementTimeoutMs: number;
  readonly lockTimeoutMs: number;
}

export function buildDataSourceOptions(settings: DatabaseSettings): DataSourceOptions {
  return {
    type: 'postgres',
    url: settings.url,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    migrationsTableName: 'typeorm_migrations',
    // Never let runtime schema synchronisation make domain changes. Migrations are
    // explicit, reviewed, and run by the guarded migration script.
    synchronize: false,
    migrationsRun: false,
    logging: false,
    extra: {
      max: settings.poolMax,
      connectionTimeoutMillis: settings.connectionTimeoutMs,
      idleTimeoutMillis: settings.idleTimeoutMs,
      application_name: 'techkraft-booking-api',
      options: [
        `-c statement_timeout=${settings.statementTimeoutMs}`,
        `-c lock_timeout=${settings.lockTimeoutMs}`,
      ].join(' '),
      allowExitOnIdle: false,
    },
  };
}
