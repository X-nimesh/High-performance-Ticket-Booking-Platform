import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';

export interface TracingConfig {
  enabled: boolean;
  serviceName: string;
  serviceVersion: string;
  tracesEndpoint: string;
}

let sdk: NodeSDK | null = null;

function tracesUrl(endpoint: string): string {
  const trimmed = endpoint.replace(/\/+$/, '');
  return trimmed.endsWith('/v1/traces') ? trimmed : `${trimmed}/v1/traces`;
}

/**
 * Start OpenTelemetry tracing when explicitly enabled.
 *
 * Local development leaves tracing disabled by default. The monitoring profile sets
 * OTEL_ENABLED=true and points the exporter at the OpenTelemetry Collector.
 *
 * Traces are exported over OTLP/HTTP. The collector decides where to send them; a
 * durable production trace backend is a human infrastructure decision.
 */
export function startTracing(config: TracingConfig): NodeSDK | null {
  if (!config.enabled || sdk) return sdk;

  const exporter = new OTLPTraceExporter({ url: tracesUrl(config.tracesEndpoint) });

  sdk = new NodeSDK({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: config.serviceName,
      [ATTR_SERVICE_VERSION]: config.serviceVersion,
    }),
    traceExporter: exporter,
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': { enabled: false },
        '@opentelemetry/instrumentation-dns': { enabled: false },
      }),
    ],
  });

  sdk.start();
  return sdk;
}

export async function shutdownTracing(): Promise<void> {
  if (!sdk) return;
  const active = sdk;
  sdk = null;
  await active.shutdown();
}
