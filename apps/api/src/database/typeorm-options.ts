import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';

/**
 * Database settings shared by the Nest runtime and the TypeORM CLI.
 *
 * These are connection mechanics only. The booking schema and transaction policy remain
 * human-owned.
 */
export interface DatabaseSettings {
  readonly url: string;
  readonly poolMax: number;
}

export function buildDataSourceOptions(settings: DatabaseSettings): DataSourceOptions {
  return {
    type: 'postgres',
    url: settings.url,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    migrationsTableName: 'typeorm_migrations',
    // Never let runtime schema synchronisation make domain changes. Migrations are
    // explicit and run by the guarded migration script.
    synchronize: false,
    migrationsRun: false,
    logging: false,
    extra: {
      max: settings.poolMax,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      application_name: 'techkraft-booking-api',
      allowExitOnIdle: false,
    },
  };
}
