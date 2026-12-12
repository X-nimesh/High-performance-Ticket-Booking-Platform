# AI Usage and Verification Record

## Purpose

This document records what AI assistance generated, what was actually verified, and what
remains untested or human-owned. It is a factual log, not a claim of production readiness.

- **Date of record:** 2026-12-11
- **AI assistant:** OpenCode
- **Model:** DeepSeek V4.1 Flash Free (`opencode/deepseek-v4.1-flash-free`)
- **Workspace:** `/Users/nimesh/Projects/techKraft-booking-platform`
- **Repository state:** git repository on `main`; HEAD `53e101e`; the working tree has
  uncommitted changes. See `git status` before committing.

## Ownership boundary

AI assistance generated the scaffold: infrastructure code, transport wiring, observability,
tests that assert the boundary, documentation, CI workflows, and Terraform. AI assistance
did **not** implement:

- the booking transaction, inventory schema/mutation, seat allocation, or double-booking
  prevention;
- payment behaviour;
- locking, retry, caching, or isolation policy inside the booking engine;
- production capacity, sizing, SLO acceptance beyond the assignment targets, migration
  compatibility, canary, approval, or rollback policy;
- any deployment to AWS or GitHub Actions;
- business metric increments.

The booking endpoint intentionally returns `501`. Its markers are preserved in
`apps/api/src/bookings/bookings.service.ts` and Terraform files.

## Generated artifacts

| Area             | Files                                                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Monorepo tooling | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, ESLint/Prettier/TS configs                                   |
| API              | `apps/api/src/**`, `apps/api/test/**`, Dockerfile, Jest configs                                                       |
| Web              | `apps/web/src/**` (booking console, readiness panel, response inspector), Vite/TS configs, nginx config, Dockerfile   |
| Monitoring       | Prometheus config/alerts, 5 Grafana dashboards, provisioning, OTel collector config                                   |
| Load             | `load/k6/*.js`, scripts to run and record environment                                                                 |
| Terraform        | `infra/terraform/modules/*`, production environment, README                                                           |
| CI/CD            | `.github/workflows/pr.yml`, `container.yml`, `deploy.yml`, `scripts/migrate.sh`                                       |
| Documentation    | architecture, ADRs, runbooks, SLO, performance, scalability, reliability, deployment, this file, human guide, handoff |

Every generated infrastructure, monitoring, workflow, and test file is AI-assisted.

## Verification performed

Environment: macOS (darwin arm64), Node v24.19.0, pnpm v11.22.0, Terraform v1.17.3,
Docker Desktop. Times are local.

### Dependency and application checks

| Command                                          | Result                                               |
| ------------------------------------------------ | ---------------------------------------------------- |
| `CI=true pnpm install --frozen-lockfile`         | Passed; lockfile up to date                          |
| `CI=true pnpm lint`                              | Passed (API and web)                                 |
| `CI=true pnpm typecheck`                         | Passed (API and web)                                 |
| `CI=true pnpm test`                              | Passed; 3 suites, 9 tests                            |
| `DATABASE_URL=... CI=true pnpm test:integration` | Passed; 1 suite, 4 tests against PostgreSQL 16       |
| `CI=true pnpm build`                             | Passed; Nest build and Vite production build         |
| `docker compose config`                          | Passed                                               |
| `docker compose --profile app build backend`     | Passed; API image built                              |
| Full Compose `app` + `monitoring` build/start    | Passed after fixes noted below; all services healthy |

The first pnpm invocation in a non-TTY shell hit pnpm 11's pre-run dependency
verification, which tried to purge `node_modules` and aborted for lack of confirmation.
`CI=true pnpm install --frozen-lockfile` restored a consistent state; subsequent plain
and `CI=true` lint/type-check/test commands passed. This was an environment/tooling
artifact, not an application failure.

### Frontend completion (2026-12-11)

The placeholder page was replaced with a responsive booking console that exercises the
real API. It does not invent events, inventory, prices, availability, or successful
bookings. The form sends `eventId`, `ticketTypeId`, `quantity`, and an idempotency key;
the result panel shows the real status, latency, request ID, response body, and request
payload. The current `501` is explained as the expected scaffold response.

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

The frontend was served through Vite, rebuilt into the Compose frontend image, and loaded
in a headless Brave/Chromium session. Screenshots of the initial state and the `501` result
were captured, inspected, and committed in [evidence](evidence/README.md). The form submission went through nginx to the running API. No
automated E2E framework, cross-browser run, or automated accessibility audit was used. A
successful `2xx` booking state was not exercised because no booking implementation exists.

### Handoff record (2026-12-11)

`HANDOFF.md` was added for the next AI agent or reviewer. It records the actual repository
and runtime state, completed work, human-owned booking work, unverified gaps, verification
commands, file map, guardrails, and the decisions Nimesh must make. The file was formatted
with Prettier and checked with `prettier --check`.

### Runtime smoke tests (full Compose stack)

| Check                             | Result                                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GET /api/health/live`            | `200`                                                                                                             |
| `GET /api/health/ready`           | `200` (database up)                                                                                               |
| `GET /api/metrics`                | `200`; Prometheus text format                                                                                     |
| `POST /api/bookings`              | `501` by design                                                                                                   |
| Frontend `http://localhost:8080/` | `200`                                                                                                             |
| Frontend `/api/health/live` proxy | `200`                                                                                                             |
| Prometheus targets                | `api`, `prometheus`, `otel-collector` all `up`                                                                    |
| Prometheus rules                  | 5 groups, 9 rules loaded                                                                                          |
| `promtool check config`           | Success                                                                                                           |
| `promtool check rules`            | Success, 9 rules                                                                                                  |
| Grafana health                    | `ok`, version 11.3.0                                                                                              |
| Grafana dashboards                | 5 provisioned: API Overview, Application Errors, Booking Performance, Node.js Runtime, PostgreSQL Connection Pool |
| Dashboard PromQL                  | 49 expressions evaluated through Prometheus; all returned `success`                                               |
| OTel Collector                    | Healthy; received and exported traces (debug exporter logged spans)                                               |

These checks prove the local plumbing works. They do **not** prove the booking engine or
production availability.

### Load checks

k6 was not installed globally. The official `grafana/k6` Docker image was used.

| Workload          | Parameters           | Result                                                                         |
| ----------------- | -------------------- | ------------------------------------------------------------------------------ |
| `health-load.js`  | 5 iterations/s, 10 s | 51 requests, 0 failures, p95 5.77 ms; thresholds passed                        |
| `booking-load.js` | 2 iterations/s, 5 s  | 11 requests, all `501`, p95 5 ms; `http_req_failed` threshold failed by design |

The booking run measures an unimplemented endpoint. It is **not** booking throughput or
latency evidence and must not be presented as such.

### Terraform

| Command                                           | Result                                 |
| ------------------------------------------------- | -------------------------------------- |
| `terraform fmt -check -recursive infra/terraform` | Passed                                 |
| `terraform init -backend=false`                   | Passed; AWS provider 5.100.0 installed |
| `terraform validate`                              | Passed                                 |

No `terraform plan` or `terraform apply` was run. No AWS resources were created.

## Failures, fixes, and untested items

### Encountered and fixed

1. **OTel Collector image tag.** `otel/opentelemetry-collector-contrib:0.115.0` no longer
   resolves on Docker Hub. The Compose file now pins `0.120.0`, which was pulled and
   validated healthy with the existing config.
2. **Grafana port conflict.** Port 3001 was already used by an unrelated local container.
   The Compose mapping now supports `GRAFANA_PORT` (default 3001); validation used
   `GRAFANA_PORT=3005`. No unrelated container was stopped.
3. **pnpm non-TTY dependency check.** A plain `pnpm lint`/`typecheck`/`test` attempted a
   purge because of pnpm 11 pre-run verification. `CI=true` was used. CI workflows are
   unaffected.

### Not verified

- No AWS plan, apply, drift detection, or deployment.
- No GitHub Actions workflow has run; the CI/CD YAML is unexecuted in GitHub.
- No production traffic, availability measurement, failover, or autoscaling event.
- No k6 multi-instance benchmark or sustained booking benchmark.
- No concurrent booking correctness tests, because the booking engine is unimplemented.
- No migration runner or schema.
- No Alertmanager/paging, durable trace backend, or SNS subscription.
- No container vulnerability scan run locally (the workflow defines Trivy).
- No browser-based visual inspection of Grafana; provisioning and query evaluation were
  verified through APIs.
- No automated frontend E2E, cross-browser, or automated accessibility testing. The
  booking console was inspected and exercised once in headless Brave/Chromium.
- No Terraform plan means resource-level validity beyond provider schema is unproven.

## Honesty rules applied

- Local load is not production traffic.
- A healthy local Compose stack does not prove 99.99% availability.
- Terraform validate does not prove deployability, capacity, or recovery.
- Empty business counters do not prove zero failures or zero double bookings.
- The `501` booking endpoint is not a working feature and has no performance result.
- No deployments, human reviews, SLO attainment, or benchmarks are claimed.

## Human review checklist

- [ ] Review the scaffold and all reserved markers.
- [ ] Implement the booking transaction and correctness tests.
- [ ] Decide schema, idempotency, retries, isolation, and migration strategy.
- [ ] Record business metrics at the transaction boundary.
- [ ] Accept or change SLOs and reliability policies.
- [ ] Review and (if appropriate) plan Terraform; never apply blindly.
- [ ] Configure AWS/GitHub environments and run the workflows.
- [ ] Re-run the verification matrix and update this document with real results.
- [ ] Replace provisional capacity/pool/autoscaling values with measured decisions.

## References

- [Progress log](../PROGRESS.md)
- [Frontend verification evidence](evidence/README.md)
- [Human implementation guide](HUMAN_IMPLEMENTATION.md)
- [SLO](SLO.md)
- [Deployment](DEPLOYMENT.md)
- [Terraform README](../infra/terraform/README.md)
- [Monitoring README](../infra/monitoring/README.md)
