# Human Implementation Checklist

Nimesh authored the `//no-ai` entities and initial migration. The local booking transaction
and its tests were AI-assisted at his request. The `#nimesh_here` markers reserve decisions
for Nimesh; they do not imply human authorship of the booking implementation. See the
[README](../README.md#booking-correctness-and-performance) for the current implementation.

## Still owned by Nimesh

- [ ] Review database constraints (nonnegative seats, booking status), cascade deletes,
      event date semantics, minor-unit pricing, indexes, and production inventory invariants.
- [ ] Decide isolation, lock/deadlock and retry policy, idempotency retention, and payments.
- [ ] Decide catalogue visibility, filtering, and response fields; add real authentication
      and authorization before exposing session history. Review the temporary entity re-exports.
- [ ] Review capacity, task and connection pools, costs, recovery targets, and the
      [deployment gates](DEPLOYMENT.md). Fill reserved decisions in the [ADRs](decisions/README.md).
- [ ] Add browser E2E, multi-instance contention, crash/restart, and a test that fails if
      concurrency protection is removed. Measure throughput/latency before making capacity claims.

## Evidence available

Local lint, typecheck, builds, 8 unit tests, and 15 PostgreSQL integration tests passed.
The standalone last-seat check passed at 2 and 10 concurrent requests. Same-key replay
allocated once in the integration test. Both Terraform environments validated locally;
neither was planned nor applied. No browser E2E or GitHub Actions run was verified.
