import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { MetricsService } from './metrics.service';

const startedAt = new WeakMap<FastifyRequest, bigint>();
const tracked = new WeakSet<FastifyRequest>();

const IGNORED_PREFIXES = ['/api/metrics'];

function isIgnored(request: FastifyRequest): boolean {
  return IGNORED_PREFIXES.some((prefix) => request.url.startsWith(prefix));
}

/**
 * Use the route template rather than the raw URL. Fastify exposes the matched route
 * through routeOptions.url; unmatched requests are grouped as "unmatched".
 */
export function routeLabel(request: FastifyRequest): string {
  const candidate = (
    request as FastifyRequest & { routeOptions?: { url?: string }; routerPath?: string }
  ).routeOptions?.url;
  if (typeof candidate === 'string' && candidate.length > 0) return candidate;

  const legacy = (request as FastifyRequest & { routerPath?: string }).routerPath;
  if (typeof legacy === 'string' && legacy.length > 0) return legacy;

  return 'unmatched';
}

function finish(
  metrics: MetricsService,
  request: FastifyRequest,
  reply: FastifyReply | null,
): void {
  if (!tracked.has(request)) return;
  tracked.delete(request);

  const start = startedAt.get(request);
  startedAt.delete(request);
  metrics.requestFinished(request.method);

  if (!reply || start === undefined) return;

  const elapsedSeconds = Number(process.hrtime.bigint() - start) / 1e9;
  metrics.observeHttpRequest(request.method, routeLabel(request), reply.statusCode, elapsedSeconds);
}

/**
 * Fastify hooks for low-cardinality HTTP metrics. Hook registration happens after the
 * Nest application is created but before it starts listening.
 */
export function registerHttpMetricsHooks(
  fastify: FastifyInstance,
  metrics: MetricsService,
): void {
  fastify.addHook('onRequest', async (request) => {
    if (isIgnored(request)) return;
    tracked.add(request);
    startedAt.set(request, process.hrtime.bigint());
    metrics.requestStarted(request.method);
  });

  fastify.addHook('onResponse', async (request, reply) => {
    finish(metrics, request, reply);
  });

  fastify.addHook('onRequestAbort', async (request) => {
    finish(metrics, request, null);
  });
}
