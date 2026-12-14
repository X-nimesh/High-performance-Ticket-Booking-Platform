import 'reflect-metadata';

import { DataSource } from 'typeorm';
import configuration from '../../config/configuration';

/**
 * Local/demo seed data.
 *
 * TypeORM does not ship a seed command, so this script uses a small DataSource and
 * parameterised SQL instead of the application entity graph. That keeps seeding usable
 * while the human-owned entity/module refactor is in progress.
 *
 * The fixed UUIDs make the seed idempotent. Re-running updates descriptive fields but
 * deliberately does not reset `available_seats`, because that would overwrite local
 * inventory changes.
 */
const EVENTS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'TechKraft Summit 2026',
    description: 'Seeded demo event for local booking development.',
    venue: 'Kathmandu Convention Center',
    startsAt: '2027-03-20T10:00:00.000Z',
    endsAt: '2027-03-20T17:00:00.000Z',
  },
  {
    id: '11111111-1111-4111-8111-222222222222',
    name: 'TechKraft Workshop Day',
    description: 'Seeded demo workshop event for local booking development.',
    venue: 'Lalitpur',
    startsAt: '2027-04-10T09:00:00.000Z',
    endsAt: '2027-04-10T16:00:00.000Z',
  },
] as const;

const TICKET_TYPES = [
  {
    id: '22222222-2222-4222-8222-111111111111',
    eventId: EVENTS[0].id,
    name: 'General Admission',
    price: 10,
    totalSeats: 200,
    availableSeats: 200,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    eventId: EVENTS[0].id,
    name: 'VIP',
    price: 100,
    totalSeats: 40,
    availableSeats: 40,
  },
  {
    id: '33333333-3333-4333-8333-111111111111',
    eventId: EVENTS[0].id,
    name: 'Front Row',
    price: 50,
    totalSeats: 60,
    availableSeats: 60,
  },
  {
    id: '33333333-3333-4333-8333-111111111111',
    eventId: EVENTS[1].id,
    name: 'Front Row',
    price: 50,
    totalSeats: 60,
    availableSeats: 60,
  },
  {
    id: '33333333-3333-4333-8333-111111111111',
    eventId: EVENTS[1].id,
    name: 'VIP',
    price: 100,
    totalSeats: 60,
    availableSeats: 60,
  },
] as const;

function assertSeedAllowed(): void {
  if (process.env.ALLOW_DB_SEED !== 'true') {
    throw new Error(
      'Refusing to seed: set ALLOW_DB_SEED=true explicitly.\n' +
        'Example: ALLOW_DB_SEED=true pnpm seed',
    );
  }
}

async function seed(): Promise<void> {
  assertSeedAllowed();

  const { database } = configuration();
  const dataSource = new DataSource({
    type: 'postgres',
    url: database.url,
    entities: [],
    migrations: [],
    synchronize: false,
    logging: false,
  });

  await dataSource.initialize();

  try {
    await dataSource.transaction(async (manager) => {
      for (const event of EVENTS) {
        await manager.query(
          `INSERT INTO "events"
             ("id", "name", "description", "venue", "starts_at", "ends_at")
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT ("id") DO UPDATE SET
             "name" = EXCLUDED."name",
             "description" = EXCLUDED."description",
             "venue" = EXCLUDED."venue",
             "starts_at" = EXCLUDED."starts_at",
             "ends_at" = EXCLUDED."ends_at",
             "updatedAt" = now()`,
          [event.id, event.name, event.description, event.venue, event.startsAt, event.endsAt],
        );
      }

      for (const ticketType of TICKET_TYPES) {
        await manager.query(
          `INSERT INTO "ticket_types"
             ("id", "name", "price", "total_seats", "available_seats", "event_id")
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT ("id") DO UPDATE SET
             "name" = EXCLUDED."name",
             "price" = EXCLUDED."price",
             "event_id" = EXCLUDED."event_id",
             "updatedAt" = now()`,
          [
            ticketType.id,
            ticketType.name,
            ticketType.price,
            ticketType.totalSeats,
            ticketType.availableSeats,
            ticketType.eventId,
          ],
        );
      }
    });

    console.log(`Seeded ${EVENTS.length} events and ${TICKET_TYPES.length} ticket types.`);
    console.log('Use these IDs in the booking console:');
    for (const event of EVENTS) {
      console.log(`  event ${event.name}: ${event.id}`);
    }
    for (const ticketType of TICKET_TYPES) {
      console.log(`  ticket ${ticketType.name}: ${ticketType.id}`);
    }
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  console.error(
    'If the tables are missing, apply migrations first: ' +
      'ALLOW_DB_MIGRATIONS=true MIGRATION_KIND=expand pnpm migrate',
  );
  process.exitCode = 1;
});
