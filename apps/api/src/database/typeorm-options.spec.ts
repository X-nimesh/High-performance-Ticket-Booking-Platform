import { buildDataSourceOptions } from './typeorm-options';

describe('buildDataSourceOptions', () => {
  const options = buildDataSourceOptions({
    url: 'postgresql://booking:local@localhost:5432/booking',
    poolMax: 7,
  });

  it('uses PostgreSQL without runtime schema synchronisation', () => {
    expect(options).toMatchObject({
      type: 'postgres',
      synchronize: false,
      migrationsRun: false,
      migrationsTableName: 'typeorm_migrations',
    });
  });

  it('passes the pool limit to the driver', () => {
    expect(options.extra).toMatchObject({
      max: 7,
      application_name: 'techkraft-booking-api',
      allowExitOnIdle: false,
    });
  });

  it('discovers entity and migration files from the database directory', () => {
    const entities = options.entities as unknown[];
    const migrations = options.migrations as unknown[];

    expect(entities).toHaveLength(1);
    expect(String(entities[0])).toContain('*.entity.{ts,js}');
    expect(migrations).toHaveLength(1);
    expect(String(migrations[0])).toContain('*.{ts,js}');
  });
});
