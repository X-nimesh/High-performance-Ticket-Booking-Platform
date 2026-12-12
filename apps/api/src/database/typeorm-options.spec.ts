import { buildDataSourceOptions } from './typeorm-options';

describe('buildDataSourceOptions', () => {
  const options = buildDataSourceOptions({
    url: 'postgresql://booking:local@localhost:5432/booking',
    poolMax: 7,
    connectionTimeoutMs: 4_000,
    idleTimeoutMs: 20_000,
    statementTimeoutMs: 3_000,
    lockTimeoutMs: 1_000,
  });

  it('uses PostgreSQL without runtime schema synchronisation', () => {
    expect(options).toMatchObject({
      type: 'postgres',
      synchronize: false,
      migrationsRun: false,
      migrationsTableName: 'typeorm_migrations',
    });
  });

  it('passes bounded pool and timeout settings to the driver', () => {
    expect(options.extra).toMatchObject({
      max: 7,
      connectionTimeoutMillis: 4_000,
      idleTimeoutMillis: 20_000,
      application_name: 'techkraft-booking-api',
      options: '-c statement_timeout=3000 -c lock_timeout=1000',
      allowExitOnIdle: false,
    });
  });

  it('discovers entity and migration files from the database directory', () => {
    const entities = options.entities as unknown[];
    const migrations = options.migrations as unknown[];

    expect(entities).toHaveLength(1);
    expect(String(entities[0])).toContain('*.entity.{ts,js}');
    expect(migrations).toHaveLength(1);
    expect(String(migrations[0])).toContain('migrations/*.{ts,js}');
  });
});
