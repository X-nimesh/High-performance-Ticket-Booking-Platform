# API feature modules

Each Nest feature module lives in its own folder here. Shared infrastructure stays outside
this directory so the feature tree stays easy to scan.

| Module      | State       | Purpose                                                                 |
| ----------- | ----------- | ----------------------------------------------------------------------- |
| `bookings/` | Implemented | Booking transaction, row lock, idempotency, and session booking history  |
| `events/`   | Implemented | Read-only event and ticket-type catalogue for the booking console        |
| `health/`   | Implemented | Liveness and database-backed readiness                                  |
| `users/`    | Implemented | Browser-session user upsert by session ID                               |

## Rules

- Keep controllers, services, DTOs, and module-local entities inside the feature folder.
- Put shared database and configuration code outside `modules/`.
- The local booking implementation is at Nimesh's explicit request. Production schema,
  index, isolation, retry, and capacity decisions remain human-owned. Preserve
  `#nimesh_here` markers.
- The browser session is not authentication. Treat every browser value as untrusted.
- The event entity is canonical in `events/`; the ticket-type entity remains in
  `bookings/`. Temporary compatibility re-exports keep the split imports working. Do not
  add duplicate entity classes for the same table.
- Event visibility, filtering, and ordering policy remain human-owned.
- Do not edit `//no-ai` entity files without permission from Nimesh.
