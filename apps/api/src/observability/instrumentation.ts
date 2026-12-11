import { startTracing } from './tracing';

const enabled = ['1', 'true', 'yes', 'on'].includes(
  (process.env.OTEL_ENABLED ?? '').toLowerCase(),
);

const endpoint =
  process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ??
  process.env.OTEL_EXPORTER_OTLP_ENDPOINT ??
  'http://localhost:4318';

// This module is imported before the Nest application so automatic instrumentation can
// patch HTTP, Fastify, and PostgreSQL modules as they are loaded.
startTracing({
  enabled,
  serviceName: process.env.OTEL_SERVICE_NAME ?? 'techkraft-booking-api',
  serviceVersion: process.env.OTEL_SERVICE_VERSION ?? '0.1.0',
  tracesEndpoint: endpoint,
});
