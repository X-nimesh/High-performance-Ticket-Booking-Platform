# API feature modules

Each Nest feature module lives in its own folder here. Shared infrastructure stays outside
this directory so the feature tree stays easy to scan.

| Module      | State       | Purpose                                                                 |
| ----------- | ----------- | ----------------------------------------------------------------------- |
| `bookings/` | Scaffold    | Booking HTTP contract and the reserved human-owned transaction boundary |
| `health/`   | Implemented | Liveness and database-backed readiness                                  |
| `users/`    | Implemented | Browser-session user upsert by session ID                               |

## Rules

- Keep controllers, services, DTOs, and module-local entities inside the feature folder.
- Put shared database and configuration code outside `modules/`.
- Booking and inventory mutation, locking, idempotency, and correctness tests remain
  human-owned. Preserve `#nimesh_here` markers.
- The browser session is not authentication. Treat every browser value as untrusted.
- Do not edit `//no-ai` entity files without permission from Nimesh.
