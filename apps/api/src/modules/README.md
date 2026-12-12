# API feature modules

Each Nest feature module lives in its own folder here. Shared infrastructure stays outside
this directory so the feature tree stays easy to scan.

| Module      | State       | Purpose                                                                 |
| ----------- | ----------- | ----------------------------------------------------------------------- |
| `bookings/` | Scaffold    | Booking HTTP contract and the reserved human-owned transaction boundary |
| `health/`   | Implemented | Liveness and database-backed readiness                                  |
| `users/`    | Planned     | Reserved for the human-owned user schema and identity contract          |

## Rules

- Keep controllers, services, DTOs, and module-local entities inside the feature folder.
- Put shared database, observability, configuration, and reliability code outside
  `modules/`.
- Booking and inventory mutation, locking, idempotency, and correctness tests remain
  human-owned. Preserve `#nimesh_here` markers.
- The users table and user persistence are not implemented by AI. Add the user entity,
  module, and any `user_id` relationship only after Nimesh defines them.
