import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

const BYPASS_PREFIXES = ['/api/health', '/api/metrics'];

function bypassed(request: FastifyRequest): boolean {
  return BYPASS_PREFIXES.some((prefix) => request.url.startsWith(prefix));
}

/**
 * Provisional per-instance concurrency guard.
 *
 * This is admission control, not a queue and not a capacity decision. The production
 * limit must be derived from measured capacity by Nimesh. Requests rejected here are
 * counted as 503 responses by the HTTP metrics hooks.
 */
export function registerOverloadProtection(
  fastify: FastifyInstance,
  maxConcurrentRequests: number,
): void {
  let inFlight = 0;
  const tracked = new WeakSet<FastifyRequest>();

  fastify.addHook('onRequest', async (request, reply) => {
    if (bypassed(request)) return;

    if (inFlight >= maxConcurrentRequests) {
      reply.header('Retry-After', '1');
      await reply.code(503).send({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Instance concurrency limit reached; retry with backoff.',
      });
      return;
    }

    inFlight += 1;
    tracked.add(request);
  });

  const release = (request: FastifyRequest, _reply: FastifyReply | null): void => {
    if (!tracked.has(request)) return;
    tracked.delete(request);
    inFlight = Math.max(0, inFlight - 1);
  };

  fastify.addHook('onResponse', async (request, reply) => release(request, reply));
  fastify.addHook('onRequestAbort', async (request) => release(request, null));
}

/**
 * Provisional request deadline. Fastify and Node do not automatically abort a
 * handler's database work when the response is sent, so this is a response deadline,
 * not a transaction cancellation mechanism. The human-owned booking implementation
 * must decide whether and how to propagate cancellation.
 */
export function registerRequestTimeout(fastify: FastifyInstance, timeoutMs: number): void {
  fastify.addHook('onRequest', async (request, reply) => {
    if (bypassed(request)) return;

    const timer = setTimeout(() => {
      if (reply.sent) return;
      reply.header('Retry-After', '1');
      void reply.code(503).send({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Request deadline exceeded.',
      });
    }, timeoutMs);
    timer.unref();

    const clear = (): void => clearTimeout(timer);
    reply.raw.once('finish', clear);
    reply.raw.once('close', clear);
  });
}
