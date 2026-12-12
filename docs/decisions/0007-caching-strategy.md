# ADR 0007: Caching strategy

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold notes)
- **Supersedes:** none

## Context

Inventory reads and event metadata may become hot paths, but caching a correctness-
sensitive value can cause oversell or stale availability. The assignment forbids Redis
and does not require a cache. The only caching present in the scaffold is HTTP/CDN
caching for static frontend assets and standard browser/proxy behaviour.

## Requirements

- Never serve stale inventory as authoritative for a booking decision.
- No Redis or external cache unless the constraint is explicitly changed.
- Any cache must have a defined invalidation and failure mode.
- Cache effectiveness must be measured, not assumed.
- No fabricated hit-ratio or latency claims.
- Static assets should be immutable and long-lived; API responses must set explicit
  cache headers.

## Alternatives considered

1. **No application cache.** Simplest correctness story; all reads go to PostgreSQL.
2. **In-process cache with TTL.** Fast but inconsistent across instances and unsafe for
   inventory unless used only for immutable reference data.
3. **PostgreSQL materialized views or summary tables.** Keeps one system of record, but
   adds refresh semantics and staleness.
4. **CDN caching for public event metadata.** Good for read-mostly content, but requires
   explicit invalidation and must not include availability used for booking.
5. **Redis or another external cache.** Not permitted by the assignment and adds an
   operational dependency.

## Position of the AI-generated scaffold

- No application-level cache exists.
- No cache library or Redis dependency is installed.
- The frontend uses hashed Vite assets; nginx/CloudFront can cache them.
- The API does not set a cache policy for booking responses. Nimesh must decide response
  caching and any `Cache-Control`/`Vary` policy.
- Metrics endpoint responses are marked `no-store`.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must decide whether any cache is justified, what may be cached, its
invalidation model, and how correctness is preserved.

## Rationale (reserved for Nimesh)

**Reserved.** Record measured hot paths and the cost of stale data. Do not add a cache
without evidence and a failure-mode analysis.

## Consequences

- Until evidence exists, PostgreSQL remains the only source of truth.
- If a cache is added, it becomes part of the booking correctness boundary and needs its
  own correctness tests.
- Static asset caching is independent of domain correctness and can be tuned freely.

## References

- `apps/web/vite.config.ts`, `apps/web/nginx.conf`
- `infra/terraform/modules/frontend`
- [Architecture overview](../architecture/overview.md)
