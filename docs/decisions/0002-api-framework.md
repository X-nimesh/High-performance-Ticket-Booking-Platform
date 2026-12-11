# ADR 0002: API framework and transport

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold notes)
- **Supersedes:** none

## Context

The API must expose a validated booking contract, health endpoints, an internal metrics
endpoint, structured logs, and tracing hooks. The booking transaction itself is reserved
for the human owner. Framework choice affects validation ergonomics, plugin compatibility,
observability, and how easy it is to keep transport code out of the booking engine.

## Requirements

- Assignment-mandated NestJS and Fastify.
- Schema validation at the HTTP boundary.
- Structured request logging with redaction.
- Route-template labels for bounded-cardinality metrics.
- Graceful shutdown and readiness/liveness separation.
- No WebSocket or microservice transport.
- Must run under CommonJS with Jest and the current OpenTelemetry packages.

## Alternatives considered

1. **Express adapter.** Largest middleware ecosystem, but slower baseline and weaker
   schema-first integration for this use case.
2. **Fastify adapter.** Lower overhead, typed hooks, route templates, plugin ecosystem
   (`@fastify/rate-limit`), and first-class OpenTelemetry instrumentation.
3. **Fastify without Nest.** Less framework overhead, but loses the mandated Nest
   structure and would make the scaffold diverge from the assignment.
4. **NestJS 12.** ESM-only at the time of writing and incompatible with the chosen
   CommonJS/Jest toolchain. NestJS 11 was selected for the scaffold.

## Position of the AI-generated scaffold

NestJS 11 with `@nestjs/platform-fastify` and Fastify 5. Transport wiring lives in
`main.ts` and `configure-application.ts`:

- Global prefix `api` and a whitelisting `ValidationPipe`.
- `@fastify/rate-limit` for per-IP request limiting, excluding health and metrics.
- Provisional per-instance concurrency admission control and response deadline.
- Pino request logging with redaction of authorization, cookies, idempotency keys, and
  payment-like fields.
- Route templates (not raw URLs) used as metric labels.
- Graceful SIGTERM/SIGINT drain with a bounded force-exit timer.

The booking service is a shell that throws `NotImplementedException`; no transaction,
locking, retry, or idempotency policy is implemented.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must accept or replace NestJS + Fastify, and may change the
transport-level reliability policy.

## Rationale (reserved for Nimesh)

**Reserved.** Record performance evidence, team familiarity, plugin risk, and migration
cost. Do not cite local synthetic results as production capacity.

## Consequences

- Nest gives a conventional module/controller/service structure and DI for metrics and
  database access.
- Fastify hooks provide admission control, deadlines, and metrics without polluting
  domain code.
- Framework versions are pinned in `apps/api/package.json` and the lockfile.
- Any move to ESM requires a deliberate Jest, Docker, and OpenTelemetry review.

## References

- `apps/api/src/main.ts`, `apps/api/src/configure-application.ts`
- `apps/api/src/reliability/fastify-reliability.ts`
- [Reliability](../RELIABILITY.md)
