# ADR 0012: CI/CD, release approval, and rollback

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (workflow scaffold)
- **Supersedes:** none

## Context

The repository needs automated validation, immutable container builds, dependency and
image scanning, and a gated production deployment example. Production approval, canary
strategy, rollback policy, and migration compatibility are human-owned. The assignment
also requires that no deployment happen automatically and that failed tests are never
bypassed.

## Requirements

- PR workflow: lockfile install, lint, type-check, unit tests, PostgreSQL integration
  tests, frontend/backend builds, Terraform format/validate.
- Container workflow: commit-SHA image, dependency/secret/config scan, image scan.
- Deployment: manual dispatch, GitHub environment gate, OIDC to AWS, ECR push, ECS task
  definition update, rolling deployment, health verification, circuit-breaker rollback,
  S3/CloudFront frontend deployment, explicit non-destructive migration option.
- No long-lived AWS keys.
- No automatic production deployment.
- Never skip failed checks.
- Canary/blue-green, approval policy, and rollback policy reserved for Nimesh.

## Alternatives considered

1. **GitHub Actions with OIDC.** Native to the repository and avoids stored AWS keys.
2. **Long-lived IAM access keys in GitHub secrets.** Simpler, but a persistent credential
   leak risk.
3. **Self-hosted CI.** More control, more maintenance and attack surface.
4. **Deploy on every main merge.** Faster feedback, but violates the manual/gated
   requirement and increases blast radius.
5. **Blue/green or canary.** Better risk control, but requires additional infrastructure
   and a human decision. The scaffold uses ECS rolling deployment as an example only.

## Position of the AI-generated scaffold

- `.github/workflows/pr.yml` validates install, lint, type-check, unit/integration tests,
  builds, Terraform format, init without backend, and validate.
- `.github/workflows/container.yml` builds a `sha-<commit>` image and runs Trivy
  filesystem/secret/config and image scans.
- `.github/workflows/deploy.yml` runs only on `workflow_dispatch`, requires
  `confirm_deploy=true`, uses the `production` environment, assumes an OIDC role, pushes
  an immutable image, optionally runs the expand-only migration guard, deploys ECS with
  `wait-for-service-stability`, verifies readiness, and deploys the frontend to S3 with a
  CloudFront invalidation.
- ECS has a deployment circuit breaker with rollback enabled. The workflow does not
  implement a canary, automatic database rollback, or approval automation.
- **No workflow has been executed against GitHub or AWS.**

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must decide approval policy, release strategy (rolling/canary/blue-
green), rollback criteria, migration sequencing, and whether the workflow remains in
GitHub Actions.

## Rationale (reserved for Nimesh)

**Reserved.** Record the risk tolerance, required reviewers, change freeze rules, and
evidence needed before production promotion.

## Consequences

- The deployment example cannot run until AWS variables, the OIDC role, the environment,
  and the ECS service exist.
- Circuit-breaker rollback restores the previous task definition, not the database.
- Container scanning can fail the build on high/critical findings; policy for exceptions
  is unresolved.
- Pull-request validation is the only CI path that has been reasoned about locally; it has
  not run in GitHub Actions.

## References

- `.github/workflows/`
- [Deployment](../DEPLOYMENT.md)
- [Runbook: failed deployment](../runbooks/failed-deployment.md)
- [ADR 0011](0011-database-migrations.md)
