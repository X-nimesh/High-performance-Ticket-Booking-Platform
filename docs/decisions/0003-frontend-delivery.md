# ADR 0003: Frontend architecture and delivery

- **Status:** Proposed
- **Date:** 2026-12-10
- **Owners:** Nimesh (decision), AI assistance (scaffold notes)
- **Supersedes:** none

## Context

The frontend is a thin client for the booking API. The assignment requires React with
Vite and TypeScript. It must be deployable as static assets, must not couple to backend
internals, and must not invent a booking UI flow that implies unsupported business
behaviour.

## Requirements

- React + Vite + TypeScript.
- Build-time API base URL configuration.
- Local development independent of Docker.
- Static production delivery through a private S3 bucket and CloudFront OAC.
- No WebSockets, server-side rendering, or a second API surface.
- Clear separation between the frontend and the booking transaction.

## Alternatives considered

1. **Single-page app with static hosting.** Simple, cache-friendly, and fits the
   assignment. Requires CORS or a reverse proxy for API calls.
2. **Server-side rendering.** Better first paint and SEO, but adds a runtime, deployment
   target, and operational surface not required by the assignment.
3. **Serve the frontend from the API container.** Fewer moving parts locally, but mixes
   release cadence and prevents independent static delivery.
4. **nginx sidecar locally plus CloudFront in AWS.** Keeps local routing close to the
   deployed model. This is what the scaffold does.

## Position of the AI-generated scaffold

`apps/web` is a Vite React app. It provides a booking console that calls the real API,
shows readiness, performs transport validation, renders the real HTTP outcome, and keeps no
fake event, inventory, price, or availability data. It loads events and ticket types from
`GET /api/events`, submits `POST /api/bookings`, and reads the session's server bookings
from `GET /api/bookings?sessionId=...`. `VITE_API_BASE_URL` is read at build time; local
development defaults to the Vite same-origin proxy, and the Compose image uses the nginx
proxy.

Local Docker uses an nginx image that serves the built assets and proxies `/api` to the
`backend` service. The Terraform frontend module creates a private S3 bucket, an Origin
Access Control, and a CloudFront distribution. The deploy workflow builds with the
deployed API base URL, syncs to S3, and invalidates CloudFront.

## Decision (reserved for Nimesh)

**Reserved.** Nimesh must decide the frontend hosting and rendering model, including
whether SSR or a CDN edge function is ever needed.

## Rationale (reserved for Nimesh)

**Reserved.** Record the trade-offs around caching, release coupling, SEO, and
operational cost.

## Consequences

- SPA delivery is cheap and scales via the CDN, but deep links need a fallback document.
- API CORS or same-origin proxying must be configured per environment.
- There is no server-side secret handling in the frontend; only public configuration may
  be embedded.
- The console only shows API states that actually exist. Success, conflict, replay, and
  sold-out states are rendered from the real API response; they are not simulated.

## References

- `apps/web/src/App.tsx`, `apps/web/nginx.conf`, `apps/web/Dockerfile`
- `infra/terraform/modules/frontend`
- [Deployment](../DEPLOYMENT.md)
