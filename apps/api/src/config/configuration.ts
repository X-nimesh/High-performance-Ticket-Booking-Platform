const toInt = (value: string | undefined, fallback: number): number => {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined || value.trim() === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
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

/**
 * Runtime configuration.
 *
 * The availability, timeout, pool, and rate-limit values below are PROVISIONAL
 * starting points for local development and assignment scaffolding. Production
 * policy belongs to Nimesh. Do not treat these values as capacity or SLO decisions.
 */
const configuration = () => ({
  app: {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: toInt(process.env.PORT, 3000),
    logLevel: process.env.LOG_LEVEL ?? 'info',
    logPretty: toBool(process.env.LOG_PRETTY, false),
    corsOrigins: splitCsv(process.env.CORS_ORIGIN, ['http://localhost:5173']),
    requestTimeoutMs: toInt(process.env.REQUEST_TIMEOUT_MS, 15_000),
    maxConcurrentRequests: toInt(process.env.MAX_CONCURRENT_REQUESTS, 200),
    shutdownGraceMs: toInt(process.env.SHUTDOWN_GRACE_MS, 20_000),
    metrics: {
      enabled: toBool(process.env.METRICS_ENABLED, true),
      authToken: process.env.METRICS_AUTH_TOKEN ?? '',
    },
  },
  database: {
    url: databaseUrl(),
    poolMax: toInt(process.env.DB_POOL_MAX, 10),
    connectionTimeoutMs: toInt(process.env.DB_CONNECTION_TIMEOUT_MS, 5_000),
    idleTimeoutMs: toInt(process.env.DB_IDLE_TIMEOUT_MS, 30_000),
    statementTimeoutMs: toInt(process.env.DB_STATEMENT_TIMEOUT_MS, 5_000),
    lockTimeoutMs: toInt(process.env.DB_LOCK_TIMEOUT_MS, 2_000),
    poolMetricsIntervalMs: toInt(process.env.DB_POOL_METRICS_INTERVAL_MS, 5_000),
  },
  rateLimit: {
    max: toInt(process.env.RATE_LIMIT_MAX, 100),
    windowMs: toInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  },
  telemetry: {
    enabled: toBool(process.env.OTEL_ENABLED, false),
    serviceName: process.env.OTEL_SERVICE_NAME ?? 'techkraft-booking-api',
    serviceVersion: process.env.OTEL_SERVICE_VERSION ?? '0.1.0',
    tracesEndpoint:
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ??
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT ??
      'http://localhost:4318',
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

  const numericKeys = [
    'PORT',
    'REQUEST_TIMEOUT_MS',
    'MAX_CONCURRENT_REQUESTS',
    'DB_POOL_MAX',
    'DB_CONNECTION_TIMEOUT_MS',
    'DB_IDLE_TIMEOUT_MS',
    'DB_STATEMENT_TIMEOUT_MS',
    'DB_LOCK_TIMEOUT_MS',
    'RATE_LIMIT_MAX',
    'RATE_LIMIT_WINDOW_MS',
  ];

  for (const key of numericKeys) {
    const raw = config[key];
    if (raw === undefined || raw === '') continue;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new Error(`${key} must be a non-negative number`);
    }
  }

  return config;
}
