import { validateEnvironment } from './configuration';

describe('validateEnvironment', () => {
  it('accepts a postgres URL and numeric values', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
        DB_POOL_MAX: '10',
      }),
    ).not.toThrow();
  });

  it('rejects a non-postgres URL', () => {
    expect(() =>
      validateEnvironment({ DATABASE_URL: 'mysql://user:pass@localhost:3306/db' }),
    ).toThrow(/postgres/);
  });

  it('rejects negative numeric configuration', () => {
    expect(() => validateEnvironment({ DB_POOL_MAX: '-1' })).toThrow(/non-negative/);
  });
});
