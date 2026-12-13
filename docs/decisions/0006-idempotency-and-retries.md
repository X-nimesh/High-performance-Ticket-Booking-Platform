# ADR 0006: Idempotency, retries, and duplicate suppression

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (production decision), AI assistance (local implementation at Nimesh's explicit request)
- **Supersedes:** none

## Context

Clients retry on timeouts, load balancers retry, and operators replay requests. A retried
booking must not allocate inventory twice. The API contract includes an
`idempotencyKey`. A local unique-key implementation exists at Nimesh's explicit request;
expiry, cleanup, production conflict semantics, and interaction with transaction retries
remain reserved for the human owner.

## Requirements

- The same idempotency key and logical request must yield at most one confirmed booking.
- A reused key with a different payload must produce a defined conflict outcome.
- Retries after a timeout or lost response must be safe.
- No user IDs, booking IDs, or idempotency keys in request logs.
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

- `bookings.idempotency_key` has a unique constraint.
- The service checks the key before opening the transaction and again after acquiring the
  ticket-type row lock.
- Replaying the same key with the same event, ticket type, quantity, and session returns the
  existing booking without decrementing inventory again.
- Reusing the key with a different payload returns `409`.
- Concurrent same-key requests resolve to the committed booking when the payload matches;
  the unique constraint remains the final backstop.
- There is no idempotency table, TTL, cleanup job, or production retry policy.
- The frontend generates a new key per attempt and rotates it after a successful booking.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must define idempotency scope, storage, expiry, conflict status,
response replay, and the retry policy for the transaction.

## Rationale (reserved for Nimesh)

**Reserved.** Record why the chosen semantics are safe for payments and bookings, and
which failure windows remain.

## Consequences

- The local booking row is the durable idempotency record, so clients can retry the same
  request safely for the tested scope.
- There is no expiry or cleanup policy; the booking row is retained indefinitely.
- A separate idempotency record would add write amplification and a cleanup job if the
  production design requires it.
- The conflict mapping must be stable enough for clients and alerts.
- Idempotency hits are distinguishable in the response via the `replayed` flag.

## References

- `apps/api/src/modules/bookings/dto/create-booking.dto.ts`
- [ADR 0005](0005-booking-transaction-and-concurrency.md)
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
