# AI Usage and Verification Record

## Contribution and ownership

AI assisted with API transport, session plumbing, database wiring, Swagger, the event
read model, frontend, Docker, tests, documentation, CI workflows, and both Terraform
scaffolds. At Nimesh’s explicit request, AI also implemented the local booking transaction,
inventory changes, pessimistic locking, idempotency, and session history, including the
concurrency tests and standalone check. The documentation consolidation was AI-assisted.

Nimesh wrote the user-owned `//no-ai` entities and initial migration. The AI did not
change the canonical definitions; two compatibility re-exports were kept with Nimesh’s
approval. The user-owned base entity lint cleanup landed separately. Reserved
`#nimesh_here` markers are not authorship claims. Payments, production schema/locking,
capacity, catalogue exposure, release policy, and AWS deployment decisions remain open
and owned by Nimesh. See the [human implementation checklist](HUMAN_IMPLEMENTATION.md).

## Recorded verification

Local booking and infrastructure checks were recorded on 2026-12-13 (macOS arm64,
Node 24, pnpm 11, Docker Desktop, PostgreSQL 16):

| Check                                                       | Result                                                                                                                                                                                    |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build`                 | API and web passed.                                                                                                                                                                       |
| `pnpm test`, `pnpm test:integration`                        | 8 unit tests across 4 suites; 15 PostgreSQL integration tests.                                                                                                                            |
| Last seat and same-key integration cases                    | Distinct keys: one `201`, one `409`. Same key: two `201`s, same booking ID, one replay. Both cases left zero seats and one booking.                                                       |
| `pnpm test:double-booking` (2 and 10 requests for one seat) | One `201` per run, all others `409`; zero seats, one booking, and temporary fixture cleanup verified.                                                                                     |
| Local Docker API and Vite                                   | Booking creation/replay, session history, Swagger UI/JSON, and event proxy verified. Manual booking removed and demo inventory restored.                                                  |
| Migration and seed                                          | Initial migration applied locally. Guarded seeding creates two demo events and three ticket types without duplicating them or resetting remaining seats; missing seed guard was rejected. |
| Terraform                                                   | Recursive format check and local validation of both roots passed. `bash -n` passed for sandbox user data; it was not executed on EC2.                                                     |

The documentation-only consolidation did not rerun application or Terraform tests. No
browser E2E, multi-instance or crash/restart test, load benchmark, GitHub Actions run,
AWS account-backed plan, apply, or deployment was verified. These results are local
correctness evidence, not proof of production capacity or availability.

The original booking and infrastructure record identifies OpenCode with DeepSeek V4.1
Flash; this consolidation used OpenCode with GPT-6.2 Sol Fast.
