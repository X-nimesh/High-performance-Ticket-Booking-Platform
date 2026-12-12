const toInt = (value: string | undefined, fallback: number): number => {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const splitCsv = (value: string | undefined, fallback: string[]): string[] => {
  if (!value) return fallback;
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
};

const databaseUrl = (): string => {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  // ECS injects individual secret keys from the RDS-managed Secrets Manager secret.
  if (process.env.DB_HOST) {
    const user = encodeURIComponent(process.env.DB_USER ?? 'booking');
    const password = encodeURIComponent(process.env.DB_PASSWORD ?? '');
    const host = process.env.DB_HOST;
    const port = process.env.DB_PORT ?? '5432';
    const name = process.env.DB_NAME ?? 'booking';
    return `postgresql://${user}:${password}@${host}:${port}/${name}`;
  }

  return 'postgresql://booking:booking_local_only@localhost:5432/booking';
};

const configuration = () => ({
  app: {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: toInt(process.env.PORT, 3000),
    corsOrigins: splitCsv(process.env.CORS_ORIGIN, ['http://localhost:5173']),
  },
  database: {
    url: databaseUrl(),
    poolMax: toInt(process.env.DB_POOL_MAX, 10),
  },
});

export type AppConfiguration = ReturnType<typeof configuration>;

export default configuration;

/**
 * Fail fast on structurally invalid values. Business limits are deliberately not
 * validated here because they are owned by the human implementation.
 */
export function validateEnvironment(config: Record<string, unknown>): Record<string, unknown> {
  const databaseUrl = config['DATABASE_URL'];
  if (typeof databaseUrl === 'string' && databaseUrl.length > 0) {
    let parsed: URL;
    try {
      parsed = new URL(databaseUrl);
    } catch {
      throw new Error('DATABASE_URL must be a valid URL');
    }
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
      throw new Error('DATABASE_URL must use the postgres:// or postgresql:// scheme');
    }
  }

  for (const key of ['PORT', 'DB_POOL_MAX']) {
    const raw = config[key];
    if (raw === undefined || raw === '') continue;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new Error(`${key} must be a non-negative number`);
    }
  }

  return config;
}
