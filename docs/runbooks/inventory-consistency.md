# Runbook: Inventory consistency violation

## Trigger

- `InventoryConsistencyViolationRecorded`
  (`increase(inventory_consistency_violation_total[5m]) > 0`).
- A customer or operator reports the same seat/ticket sold twice.
- A reconciliation query finds inventory that does not match confirmed bookings.

This is a **critical correctness incident**, not a performance incident. Treat suspected
double booking or oversell as data-integrity impact until proven otherwise.

## Impact

- Revenue loss, customer harm, and loss of trust.
- Possible duplicate charges if payments are integrated.
- Manual reconciliation may be required.

## Important honesty rule

The business counter is only incremented by the human-owned transaction boundary. If the
counter is absent or zero, that does **not** prove there are no double bookings. Absence
of evidence is not evidence of correctness.

## First 10 minutes

1. Preserve evidence before changing anything:
   - timestamp and metric query result;
   - request IDs from affected bookings;
   - relevant logs (with secrets redacted);
   - the current task definition revision and database state.

2. Confirm the signal is not a test or staging artifact. Check the environment label and
   the metric's process/instance.

3. Query the booking and inventory tables **read-only** using the schema owned by Nimesh.
   Example shape only; adjust to the real schema:

   ```sql
   -- Inspect recent bookings for the same event/ticket type.
   SELECT id, event_id, ticket_type_id, quantity, status, created_at
   FROM bookings
   WHERE created_at > now() - interval '2 hours'
   ORDER BY created_at DESC
   LIMIT 100;
   ```

4. Compare inventory counters/rows with the sum of confirmed bookings. Use a query that
   is appropriate for the implemented model; do not assume a specific schema.

5. Check whether a recent deploy, migration, or manual operation correlates with the
   signal.

6. Check whether the same idempotency key or client request produced multiple bookings:

   ```sql
   -- Example shape only; use the real idempotency columns.
   SELECT idempotency_key, count(*)
   FROM bookings
   WHERE created_at > now() - interval '2 hours'
   GROUP BY idempotency_key
   HAVING count(*) > 1;
   ```

7. Determine whether the violation is ongoing. Stop new booking traffic only if Nimesh
   approves; disabling the endpoint is a business decision.

## Containment options (policy reserved for Nimesh)

- Pause new bookings behind an approved mechanism.
- Freeze deploys and migrations related to inventory.
- Correct data only with a reviewed, reversible script and a backup/snapshot.
- Refund/rebook customers only with an approved business process.
- Do not "fix" the counter, delete evidence, or claim the issue is resolved because the
  alert stopped.

## Metrics and dashboards

- Booking Performance: business counters (may be empty until implemented)
- Application Errors: business failures and consistency violations
- Inventory reconciliation queries in the incident record

## Follow-up

- Write a post-incident review with a timeline and affected bookings.
- Add a regression test that would have failed before the fix.
- Verify the concurrency control still holds under multiple API instances and restarts.
- Record the remediation in the incident system; do not fabricate a human review.

## References

- [ADR 0005](../decisions/0005-booking-transaction-and-concurrency.md)
- [Human implementation guide](../HUMAN_IMPLEMENTATION.md)
- [SLO](../SLO.md)
