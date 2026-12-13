# Performance-Critical Path

This is a correctness-oriented local implementation, not a throughput benchmark.

## Where the business logic lives

- `apps/api/src/modules/bookings/bookings.service.ts`
  - `createBooking` is the main booking path.
  - `getBookingsForSession` is the session-scoped read path.
- `apps/api/src/modules/bookings/bookings.controller.ts`
  - HTTP boundary for `POST /api/bookings` and `GET /api/bookings`.
- `apps/api/test/health.integration.spec.ts`
  - PostgreSQL integration tests, including the concurrent last-seat test.
- `apps/web/src/components/BookingConsole.tsx`
  - Booking form, event/ticket selectors, success state, and server booking list.

## Booking transaction

`createBooking` uses a TypeORM `QueryRunner`:

1. Check the unique idempotency key outside the transaction for a replay.
2. `queryRunner.connect()` and `queryRunner.startTransaction()`.
3. Lock the selected `ticket_types` row with `pessimistic_write`.
4. Verify the ticket type belongs to the selected event.
5. Re-check the idempotency key after the lock; a concurrent same-key request may have
   committed while this transaction waited.
6. Check `available_seats >= quantity`.
7. Upsert the browser-session user.
8. Decrement `available_seats` and insert the booking.
9. Commit, or roll back on any failure.

The lock is scoped to one ticket type row. Different ticket types do not block each other,
and the transaction does not call an external service.

## Idempotency

`bookings.idempotency_key` is unique. Replaying the same key with the same payload returns
the existing booking and does not decrement inventory again. Reusing the key with a
different payload returns `409`.

## Concurrency evidence

The last-seat integration test sends two concurrent requests with different idempotency
keys for a ticket type with one remaining seat. It asserts:

- one request returns `201`;
- one request returns `409`;
- `available_seats` ends at `0`;
- only one booking row exists for that ticket type.

A second test sends two concurrent requests with the **same** idempotency key for a
one-seat ticket type. It asserts both requests return `201` with the same booking ID, one
response is marked as a replay, inventory ends at `0`, and only one booking row exists.

The full integration suite passed locally: 15 tests across 1 suite. This is local
correctness evidence, not proof of production capacity.

## Standalone local check

`scripts/test-double-booking.sh` exercises the running API and PostgreSQL without going
through Jest. It creates a temporary event and ticket type, fires concurrent requests, and
asserts:

- exactly `TOTAL_SEATS` requests return `201`;
- the remaining requests return `409`;
- `available_seats` ends at `0`;
- exactly `TOTAL_SEATS` booking rows exist;
- the temporary event, ticket type, users, and bookings are removed on exit.

Run it from the repository root with the API and Docker Compose PostgreSQL running:

```bash
pnpm test:double-booking
REQUESTS=10 TOTAL_SEATS=1 pnpm test:double-booking
```

Actual local results:

- 2 requests / 1 seat: 1 confirmed, 1 conflict, 0 remaining, 1 booking row.
- 10 requests / 1 seat: 1 confirmed, 9 conflicts, 0 remaining, 1 booking row.

`REQUESTS` is capped at 20. `KEEP_TEST_DATA=true` keeps the temporary rows for inspection.
`BASE_URL` overrides the API origin. This is a correctness check, not a load test.

## Not measured

- No throughput, latency percentile, or load-test result.
- No production traffic.
- No database connection-pool sizing or index tuning.
- No multi-instance deployment test.
- No SLO, availability, or capacity claim.

Connection-pool sizing, indexes, isolation-level changes, retry policy, and production
capacity remain Nimesh's decisions.
