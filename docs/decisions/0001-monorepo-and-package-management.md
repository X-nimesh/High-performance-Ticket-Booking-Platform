# ADR 0001: Monorepo and package management

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold notes)
- **Supersedes:** none

## Context

The assignment requires a backend, a frontend, shared tooling, load tests, monitoring
configuration, and Terraform in one deliverable. The repository started empty, so the
shape chosen here affects install time, CI caching, dependency isolation, and how easily
the booking owner can work without touching infrastructure.

## Requirements

- One install command and one lockfile for reproducible CI.
- Clear separation between `apps/api`, `apps/web`, and non-application assets.
- No hidden dependency sharing between frontend and backend.
- Commands usable on macOS and Linux CI without globally installed project tooling.
- Infrastructure and monitoring remain optional for normal development.
- Assignment-mandated stack: pnpm workspaces.

## Alternatives considered

1. **Single package with backend and frontend folders.** Simple, but mixes React and
   Nest dependency trees, complicates lint/typecheck scoping, and makes Docker builds
   larger.
2. **Polyrepo.** Strong isolation, but the assignment is a single deliverable and
   cross-repo versioning would add ceremony without benefit.
3. **pnpm workspace monorepo.** Isolated dependency resolution, one lockfile, filtered
   scripts, and efficient disk use. Requires pnpm-specific Docker deploy handling.
4. **npm or Yarn workspaces.** Viable, but the assignment mandates pnpm and pnpm's strict
   dependency layout surfaces undeclared imports earlier.

## Position of the AI-generated scaffold

The repository is a pnpm workspace:

```text
apps/api       NestJS API
apps/web       React/Vite frontend
load/k6        Grafana k6 workloads
infra          monitoring and Terraform (not workspace packages)
docs           architecture, ADRs, runbooks, SLOs
scripts        operational shell scripts
```

Root scripts fan out with `pnpm --filter` or `pnpm -r`. The API Dockerfile uses
`pnpm deploy --legacy` to produce a self-contained runtime tree. No shared TypeScript
package exists, so the API and web app cannot accidentally couple through workspace
imports.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must confirm the monorepo/workspace choice or select another
repository strategy. No AI-authored text in this record constitutes that decision.

## Rationale (reserved for Nimesh)

**Reserved.** Record the reasoning, including team workflow, CI cost, release cadence,
and whether independent deployability is required.

## Consequences

- One lockfile and one CI install path simplify validation.
- Strict pnpm resolution can expose missing dependencies that npm would hoist silently.
- Docker builds require workspace-aware copying and `pnpm deploy`.
- A future shared package must be added deliberately and reflected in Docker and CI.

## References

- `pnpm-workspace.yaml`, `package.json`, `apps/api/Dockerfile`
- [Architecture overview](../architecture/overview.md)
- [Deployment](../DEPLOYMENT.md)
