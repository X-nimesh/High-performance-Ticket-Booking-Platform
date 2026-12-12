# k6 Workloads

## Scripts

- `k6/booking-load.js` — constant-arrival-rate workload against `POST /api/bookings`.
  Unique idempotency key per iteration (never a metric label).
- `k6/health-load.js` — readiness endpoint workload for transport/runtime measurement.
  This is not a booking benchmark.

## Modes

```bash
pnpm load:single   # API_URL default http://localhost:3000
pnpm load:multi    # starts backend-secondary, uses ports 3000 and 3001
pnpm load:dashboard
```

`load:multi` requires Docker Compose and starts a second API container sharing the same
PostgreSQL database. This is a local comparison, not a production topology.

If k6 is not installed globally, use the official image against the Compose network:

```bash
docker run --rm --network techkraft-booking-platform_default \
  -v "$PWD/load/k6:/scripts:ro" \
  -e API_URL=http://backend:3000 -e RATE=5 -e DURATION=10s \
  grafana/k6 run /scripts/health-load.js
```

The network name may differ by Compose project; check `docker network ls`.

## Environment

- `RATE` (requests per second, default 20)
- `DURATION` (default 2m)
- `PRE_ALLOCATED_VUS`, `MAX_VUS`
- `EVENT_ID`, `TICKET_TYPE_ID`
- `API_URLS` (comma-separated) or `API_URL`

Each run writes a summary and an environment record under `load/results/` (ignored by
git). Hardware, OS, Node, Docker, and k6 versions are recorded for reproducibility.

## Current limitation

`POST /api/bookings` returns `501` until Nimesh implements the booking transaction. The
k6 thresholds will therefore fail, and the run says nothing about booking throughput or
correctness. The workload sends a synthetic customer object because the transport DTO
requires one; it is not a persisted user record. See `docs/PERFORMANCE.md`.
