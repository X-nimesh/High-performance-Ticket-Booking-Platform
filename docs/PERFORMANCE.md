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
5. Check `available_seats >= quantity`.
6. Upsert the browser-session user.
7. Decrement `available_seats` and insert the booking.
8. Commit, or roll back on any failure.

The lock is scoped to one ticket type row. Different ticket types do not block each other,
and the transaction does not call an external service.

## Idempotency

`bookings.idempotency_key` is unique. Replaying the same key with the same payload returns
the existing booking and does not decrement inventory again. Reusing the key with a
different payload returns `409`.

## Concurrency evidence

The integration test sends two concurrent requests for a ticket type with one remaining
seat. It asserts:

- one request returns `201`;
- one request returns `409`;
- `available_seats` ends at `0`;
- only one booking row exists for that ticket type.

The full integration suite passed locally: 14 tests across 1 suite. This is local
correctness evidence, not proof of production capacity.

## Not measured

- No throughput, latency percentile, or load-test result.
- No production traffic.
- No database connection-pool sizing or index tuning.
- No multi-instance deployment test.
- No SLO, availability, or capacity claim.

Connection-pool sizing, indexes, isolation-level changes, retry policy, and production
capacity remain Nimesh's decisions.
