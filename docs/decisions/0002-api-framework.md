# ADR 0002: API framework and transport

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold notes)
- **Supersedes:** none

## Context

The API must expose a validated booking contract and health endpoints. A local booking
transaction exists at Nimesh's explicit request; production transaction policy remains
human-owned. Framework choice affects validation ergonomics, plugin compatibility, and how
easy it is to keep transport code out of the booking engine.

## Requirements

- Assignment-mandated NestJS and Fastify.
- Schema validation at the HTTP boundary.
- Graceful shutdown and readiness/liveness separation.
- No WebSocket or microservice transport.
- Must run under CommonJS with Jest.

## Alternatives considered

1. **Express adapter.** Largest middleware ecosystem, but slower baseline and weaker
   schema-first integration for this use case.
2. **Fastify adapter.** Lower overhead, typed hooks, route templates, and a small
   transport surface.
3. **Fastify without Nest.** Less framework overhead, but loses the mandated Nest
   structure and would make the scaffold diverge from the assignment.
4. **NestJS 12.** ESM-only at the time of writing and incompatible with the chosen
   CommonJS/Jest toolchain. NestJS 11 was selected for the scaffold.

## Position of the AI-generated scaffold

NestJS 11 with `@nestjs/platform-fastify` and Fastify 5. Transport wiring lives in
`main.ts` and `configure-application.ts`:

- Global prefix `api` and a whitelisting `ValidationPipe`.
- CORS configured from `CORS_ORIGIN`.
- Built-in Nest shutdown hooks.
- One console line per request with method, path, status, and duration.

The local booking service uses a TypeORM transaction and a `pessimistic_write` row lock at
Nimesh's explicit request. Production isolation, retry, index, and capacity policy remain
unresolved.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must accept or replace NestJS + Fastify.

## Rationale (reserved for Nimesh)

**Reserved.** Record performance evidence, team familiarity, plugin risk, and migration
cost. Do not cite local synthetic results as production capacity.

## Consequences

- Nest gives a conventional module/controller/service structure and DI for database
  access.
- Framework versions are pinned in `apps/api/package.json` and the lockfile.
- Any move to ESM requires a deliberate Jest and Docker review.

## References

- `apps/api/src/main.ts`, `apps/api/src/configure-application.ts`
- [Architecture overview](../architecture/overview.md)
