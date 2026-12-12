# ADR 0005: Booking transaction and concurrency control

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision and implementation), AI assistance (requirements only)
- **Supersedes:** none

## Context

The assignment's central correctness requirement is that a ticket is never sold twice
under concurrent requests, including across multiple API instances. The booking
transaction also touches inventory, booking records, idempotency state, and payment
outcomes. These decisions are explicitly human-owned: AI assistance must not implement
inventory mutation, locking, retries inside the transaction, isolation policy, or
double-booking prevention.

The current API exposes `POST /api/bookings` and returns `501`. No schema or transaction
exists.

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

- The booking endpoint, DTO, module, and service shell compile.
- `BookingsService.createBooking` contains `#nimesh_here` markers and throws
  `NotImplementedException`.
- `DatabaseService` exposes the TypeORM `DataSource` and supports explicit
  `createQueryRunner()` transactions so Nimesh can write the boundary explicitly.
- Business counters exist but no AI-owned code increments them.
- No inventory schema, allocation algorithm, isolation level, or retry policy is
  implemented.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must choose the transaction boundary, isolation level, locking or
conditional-write strategy, deadlock handling, and sold-out semantics. No AI-authored
text here is a decision.

## Rationale (reserved for Nimesh)

**Reserved.** Record the expected contention profile, correctness argument, abort/retry
behaviour, and the tests that demonstrate the invariant.

## Consequences

- Until this decision is implemented, `POST /api/bookings` remains unimplemented and no
  performance result from it is meaningful.
- The chosen strategy determines pool pressure, latency under contention, and failure
  modes that runbooks must cover.
- Correctness tests must include concurrent attempts against the same inventory and must
  assert both the final inventory and the set of confirmed bookings.

## Required correctness evidence (human-owned)

At minimum, the implementation should provide:

- A database-level invariant test with many concurrent requests for the same ticket.
- A restart/crash test showing no partial booking is visible.
- A duplicate-request test that proves idempotency does not create a second allocation.
- A test that maps conflict and sold-out conditions to stable HTTP/business outcomes.
- A recorded explanation of why the test would fail if the concurrency control were
  removed. Zero observed double bookings in a short local run is not proof of correctness.

## References

- `apps/api/src/modules/bookings/bookings.service.ts`
- `apps/api/src/database/database.module.ts`
- [Runbook: inventory consistency](../runbooks/inventory-consistency.md)
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
