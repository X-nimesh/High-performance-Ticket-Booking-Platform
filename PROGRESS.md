# Progress Log

This file is the running record of what has been built, what was actually verified, and
what remains human-owned. It is intentionally factual: a checked box means the command or
inspection happened, not that the production system is ready.

- **Last updated:** 2026-12-11
- **Repository state:** git repository on `main`; HEAD `53e101e`; the working tree has
  uncommitted changes. See `git status` before handing off or committing.
- **Current milestone:** complete the frontend console without inventing booking behaviour.

## Current snapshot

| Area                            | State                                                                |
| ------------------------------- | -------------------------------------------------------------------- |
| Monorepo and tooling            | Complete                                                             |
| NestJS/Fastify API              | Complete transport shell; booking endpoint returns `501` by design   |
| PostgreSQL integration          | Running locally; health checks and integration tests pass            |
| Frontend console                | Complete scaffold UI; calls the real API and shows the real response |
| Observability                   | Pino, Prometheus, Grafana, OTel collector verified locally           |
| Prometheus rules and dashboards | 9 rules, 5 dashboards, all 49 PromQL expressions evaluated           |
| k6 smoke workloads              | Short smoke runs only; not booking benchmarks                        |
| Terraform                       | Formatted and validated with `init -backend=false`; never applied    |
| CI/CD workflows                 | Written; not executed in GitHub                                      |
| AWS deployment                  | None                                                                 |
| Booking schema/transaction      | **Reserved for Nimesh**                                              |
| Double-booking correctness      | **Not implemented or proven**                                        |

## Completed

### 2026-12-10 — scaffold, API, observability, infrastructure, docs

- pnpm workspace with NestJS 11/Fastify 5 API and React 19/Vite web app.
- PostgreSQL pool, liveness/readiness, graceful shutdown, request limits, rate limiting,
  timeouts, and provisional reliability configuration.
- Pino structured logging, Prometheus metrics, OTel tracing, Grafana provisioning, five
  dashboards, and nine alert rules.
- Docker Compose profiles for `app`, `monitoring`, and `multi`.
- k6 health and booking smoke workloads plus environment-recording scripts.
- Terraform modules for networking, ECS, ECR, RDS, frontend, IAM, and observability with
  a production environment composition. `terraform fmt -check` and `validate` passed.
- GitHub Actions PR validation, container build/scan, and manual gated OIDC deployment.
- Documentation: architecture, 12 ADRs, 7 incident runbooks, SLO, performance,
  scalability, reliability, deployment, AI usage, and human implementation guide.

### 2026-12-11 — frontend console

- Replaced the placeholder page with a complete responsive booking console.
- Added a live readiness panel that calls `/api/health/ready` every 30 seconds and reports
  the real database check, latency, and last-checked time.
- Added a booking form for `eventId`, `ticketTypeId`, `quantity`, and an idempotency key.
  The idempotency key is generated in the browser and can be regenerated.
- Added client-side transport validation only. Business validation remains server-owned.
- Added a request/response inspector showing the real HTTP status, latency, request ID,
  response body, and request payload.
- Added a session-only attempt history. It is clearly labelled as in-memory browser state,
  not server-side booking data.
- Added explicit handling and explanation for `501`, `400`/`422`, `409`, `429`, `5xx`, and
  network failures. The UI never converts `501` or a network error into a fake success.
- Added ownership sections that separate AI-assisted scaffolding, human-owned booking
  correctness, and claims that are not fabricated.
- Added a favicon, accessible form labels, error associations, skip link, focus states,
  reduced-motion handling, and responsive layouts.
- No event catalogue, inventory, prices, availability, or booking success data was
  invented.
- Created [HANDOFF.md](HANDOFF.md) for the next AI agent with current state, gaps,
  guardrails, and questions that require Nimesh's decisions.

## Verification record

### Frontend and monorepo checks (2026-12-11)

| Command                                       | Result                                                                                                                        |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `CI=true pnpm install --frozen-lockfile`      | Passed; lockfile valid after formatting                                                                                       |
| `CI=true pnpm format:check`                   | Passed; repository-wide Prettier check                                                                                        |
| `CI=true pnpm lint`                           | Passed for API and web after fixing a React hook lint error                                                                   |
| `CI=true pnpm typecheck`                      | Passed for API and web                                                                                                        |
| `CI=true pnpm build`                          | Passed; Nest build and Vite production build completed                                                                        |
| `CI=true pnpm test`                           | Passed; 3 suites, 9 tests                                                                                                     |
| `DATABASE_URL=... pnpm test:integration`      | Passed; 1 suite, 4 tests against PostgreSQL                                                                                   |
| `curl http://localhost:5173/`                 | `200`; Vite served the updated HTML shell                                                                                     |
| `GET /api/health/ready`                       | `200`; `{"status":"ok","checks":{"database":"up"}}`                                                                           |
| `POST /api/bookings`                          | `501` by design; JSON message points to the human implementation guide                                                        |
| `docker compose --profile app build frontend` | Passed; production frontend image rebuilt                                                                                     |
| `curl http://localhost:8080/`                 | `200`; nginx served the rebuilt HTML shell                                                                                    |
| `curl http://localhost:8080/api/health/ready` | `200`; nginx proxy reached the backend                                                                                        |
| Headless Brave (Chromium) interaction         | Filled the form and submitted; API returned `501`; UI showed "Booking engine reserved", "Request result", and history `1 / 6` |

The frontend was served locally through Vite, rebuilt into the Compose frontend image, and
loaded in a headless Brave/Chromium session. Screenshots of the initial state and the
`501` result were captured, inspected, and committed in
[docs/evidence](docs/evidence/README.md). The form submission went through nginx to the
running API. These checks confirm that the UI shell compiles, renders, and displays the
real HTTP outcome; they do not confirm booking behaviour.

### Not yet verified for the frontend

- No automated frontend E2E framework, cross-browser run, or automated accessibility audit
  was run. The visual check used a single headless Chromium session.
- No interaction test was run against a successful `2xx` booking response, because no
  booking implementation exists.
- Validation-error, rate-limit, network-failure, and history-selection interactions were
  not exercised beyond the successful submit path.

### Previously verified (2026-12-10)

| Check                           | Result                                               |
| ------------------------------- | ---------------------------------------------------- |
| `CI=true pnpm test`             | Passed; 3 suites, 9 tests                            |
| PostgreSQL integration tests    | Passed; 1 suite, 4 tests                             |
| Docker Compose app + monitoring | Healthy locally                                      |
| Prometheus targets              | 3 up                                                 |
| Prometheus rules                | 5 groups, 9 rules; `promtool` checks passed          |
| Grafana dashboards              | 5 provisioned; 49 PromQL expressions evaluated       |
| OTel Collector                  | Healthy; received and exported traces                |
| k6 health smoke                 | 51 requests, 0 failures, p95 5.77 ms                 |
| k6 booking smoke                | All requests `501`; not booking performance evidence |

## Human-owned work remaining

1. Design and implement the booking schema, constraints, and indexes.
2. Implement the transaction, isolation/locking strategy, inventory mutation, and
   double-booking prevention.
3. Implement durable idempotency and replay/conflict semantics.
4. Record business metrics at the real transaction boundary.
5. Add concurrency, replay, crash/restart, and multi-instance correctness tests.
6. Choose and implement the migration runner with expand/contract compatibility.
7. Review reliability, capacity, pool, autoscaling, and SLO policies.
8. Review Terraform, configure remote state and environment values, then plan in a
   controlled account. Never apply blindly.
9. Configure GitHub environments/OIDC and run the workflows.
10. Re-run the verification matrix and update this file with real results.

## Next recommended steps

1. Implement the booking engine using [docs/HUMAN_IMPLEMENTATION.md](docs/HUMAN_IMPLEMENTATION.md).
2. Once a real success contract exists, add a frontend E2E test for success, conflict, and
   idempotent replay states.
3. Run a visual and accessibility review in a connected desktop browser.
4. Rebuild the frontend container after UI changes if using the Compose profile.
5. Add real benchmark results only after a booking implementation exists, with environment
   and limitations recorded.

## Related records

- [README](README.md)
- [AI handoff](HANDOFF.md)
- [AI usage and verification](docs/AI_USAGE.md)
- [Human implementation guide](docs/HUMAN_IMPLEMENTATION.md)
- [SLO](docs/SLO.md)
- [Performance](docs/PERFORMANCE.md)
- [Deployment](docs/DEPLOYMENT.md)
