# ADR 0005: Booking transaction and concurrency control

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (production decision), AI assistance (local implementation at Nimesh's explicit request)
- **Supersedes:** none

## Context

The assignment's central correctness requirement is that a ticket is never sold twice
under concurrent requests, including across multiple API instances. The booking
transaction also touches inventory, booking records, idempotency state, and payment
outcomes.

The API now has a local booking implementation at Nimesh's explicit request. It uses a
TypeORM transaction and a `pessimistic_write` row lock. Production isolation, retry,
index, and capacity policy remain human-owned decisions.

## Requirements

- A confirmed booking must correspond to exactly one unit of allocated inventory.
- No oversell under concurrent requests, retries, or process crashes.
- Cross-instance correctness; an in-process mutex is insufficient.
- Bounded lock and statement waits with observable failures.
- Deterministic, documented behaviour for sold-out and conflict cases.
- No partial writes on failure.
- A machine-checkable invariant that can be tested concurrently.
- Business metrics recorded only at the transaction boundary.
- No Kafka, microservices, Redis, or external payment integration.

## Alternatives considered

These are recorded for Nimesh's evaluation; the scaffold selects none.

1. **Pessimistic row locking** (`SELECT ... FOR UPDATE`) around the inventory row.
   Simple invariant, but lock wait and deadlock behaviour must be managed.
2. **Optimistic concurrency** with a version column and conditional update. Avoids long
   locks, but requires retry semantics and careful idempotency interaction.
3. **Unique constraint or conditional insert/update** that makes oversell a database
   error. Strong backstop, but must map the error to a stable booking outcome.
4. **Serializable isolation** with retry on serialization failure. Strong semantics, but
   higher abort rates and requires a retry policy.
5. **A single-writer queue or database advisory lock.** Not chosen by the scaffold and
   constrained by the no-broker rule; a global lock may also become a bottleneck.
6. **Application-level mutex.** Rejected as a correctness mechanism because it does not
   span instances or restarts.

## Position of the AI-generated scaffold

- The local `BookingsService.createBooking` opens a TypeORM `QueryRunner` transaction.
- It locks the selected `ticket_types` row with `pessimistic_write`, checks
  `available_seats`, decrements inventory, inserts the booking, and commits.
- Any failure rolls back the transaction. The unique `idempotency_key` prevents duplicate
  booking rows.
- The integration suite includes a concurrent last-seat test: one `201`, one `409`, zero
  remaining seats, and one booking row.
- The `#nimesh_here` markers remain for review.
- No business metrics are recorded.
- The entities and initial migration remain user-owned `//no-ai` files. The production
  isolation level, retry policy, database constraint policy, and index strategy are not
  decided.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must choose the transaction boundary, isolation level, locking or
conditional-write strategy, deadlock handling, and sold-out semantics. No AI-authored
text here is a decision.

## Rationale (reserved for Nimesh)

**Reserved.** Record the expected contention profile, correctness argument, abort/retry
behaviour, and the tests that demonstrate the invariant.

## Consequences

- A local `POST /api/bookings` implementation exists, so the endpoint can be exercised.
- The production strategy is still open; the local lock scope determines pool pressure,
  latency under contention, and failure modes that production policy must handle.
- Correctness tests include concurrent attempts against the same inventory and assert both
  the final inventory and the set of confirmed bookings.

## Required correctness evidence (human-owned)

The local implementation provides:

- A concurrent last-seat test with two requests: one `201`, one `409`, zero remaining seats,
  and one booking row.
- A concurrent same-key test: two `201` responses, the same booking ID, one replay, zero
  remaining seats, and one booking row.
- A duplicate-request test proving idempotency does not create a second allocation.
- Sold-out, event-mismatch, and same-key/different-payload conflict tests.

Still required for a production decision:

- A higher-concurrency database-level invariant test.
- A restart/crash test showing no partial booking is visible.
- A multi-instance test against shared PostgreSQL.
- A recorded explanation of why the test would fail if the concurrency control were
  removed. Zero observed double bookings in a short local run is not proof of correctness.

## References

- `apps/api/src/modules/bookings/bookings.service.ts`
- `apps/api/src/database/database.module.ts`
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
