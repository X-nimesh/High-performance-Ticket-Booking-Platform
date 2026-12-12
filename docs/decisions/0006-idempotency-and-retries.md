# ADR 0006: Idempotency, retries, and duplicate suppression

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision and implementation), AI assistance (requirements only)
- **Supersedes:** none

## Context

Clients retry on timeouts, load balancers retry, and operators replay requests. A retried
booking must not allocate inventory twice. The API contract includes an
`idempotencyKey`, but its scope, storage, expiry, conflict semantics, and interaction
with transaction retries are reserved for the human owner. AI assistance must not invent
them.

## Requirements

- The same idempotency key and logical request must yield at most one confirmed booking.
- A reused key with a different payload must produce a defined conflict outcome.
- Retries after a timeout or lost response must be safe.
- No user IDs, booking IDs, or idempotency keys as metric labels.
- Idempotency state must survive process restarts.
- Concurrent requests with the same key must not race into two bookings.
- Cleanup/expiry policy must be explicit and tested.
- No Redis unless Nimesh explicitly changes the constraint.

## Alternatives considered

1. **Unique idempotency table keyed by client key**, written in the same transaction as
   the booking. Durable and atomic, but requires schema and conflict handling.
2. **Unique constraint on a derived request hash.** Strong for exact replays, but
   payload canonicalization and scope must be defined.
3. **Client-supplied key stored on the booking row.** Simple, but concurrency and
   conflict semantics still need a unique constraint and a response replay strategy.
4. **Best-effort in-memory deduplication.** Rejected for correctness across instances and
   restarts.
5. **No idempotency support.** Simplest, but unsafe for retried payments and bookings.

## Position of the AI-generated scaffold

- `CreateBookingDto` accepts `idempotencyKey` with transport validation only.
- Pino redacts the request body field from logs.
- No idempotency table, cache, TTL, conflict response, or replay mechanism exists.
- The k6 workload generates a unique key per iteration so it does not accidentally
  measure idempotency hits.
- `idempotency_hit_total` is registered but never incremented by AI code.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must define idempotency scope, storage, expiry, conflict status,
response replay, and the retry policy for the transaction.

## Rationale (reserved for Nimesh)

**Reserved.** Record why the chosen semantics are safe for payments and bookings, and
which failure windows remain.

## Consequences

- Leaving the key as transport-only means clients cannot safely retry yet.
- A durable idempotency record adds write amplification and a cleanup job.
- The conflict mapping must be stable enough for clients and alerts.
- Metrics must distinguish genuine idempotency hits from duplicate business requests
  without high-cardinality labels.

## References

- `apps/api/src/modules/bookings/dto/create-booking.dto.ts`
- `apps/api/src/observability/business-metrics.interface.ts`
- [ADR 0005](0005-booking-transaction-and-concurrency.md)
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
