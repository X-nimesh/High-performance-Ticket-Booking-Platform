import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-application';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const describeWithDatabase = hasDatabase ? describe : describe.skip;

describeWithDatabase('API integration (requires PostgreSQL)', () => {
  let app: NestFastifyApplication;
  let dataSource: DataSource;
  let testEventId: string;
  let otherEventId: string;
  let testTicketTypeId: string;
  let lastSeatTicketTypeId: string;
  let sameKeyTicketTypeId: string;
  let soldOutTicketTypeId: string;

  const bookingKeyPrefix = 'integration-booking-';
  const sessionPrefix = 'integration-booking-session-';

  function bookingPayload(
    options: {
      eventId?: string;
      ticketTypeId?: string;
      quantity?: number;
      idempotencyKey?: string;
      sessionId?: string;
    } = {},
  ) {
    const suffix = randomUUID();
    return {
      eventId: options.eventId ?? testEventId,
      ticketTypeId: options.ticketTypeId ?? testTicketTypeId,
      quantity: options.quantity ?? 1,
      idempotencyKey: options.idempotencyKey ?? `${bookingKeyPrefix}${suffix}`,
      customer: {
        name: 'Integration Booking',
        email: `${sessionPrefix}${suffix}@example.com`,
        sessionId: options.sessionId ?? `${sessionPrefix}${suffix}`,
      },
    };
  }

  beforeAll(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter({ trustProxy: true }),
      { logger: false, abortOnError: false },
    );
    await configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    dataSource = app.get(DataSource);
    testEventId = randomUUID();
    otherEventId = randomUUID();
    testTicketTypeId = randomUUID();
    lastSeatTicketTypeId = randomUUID();
    sameKeyTicketTypeId = randomUUID();
    soldOutTicketTypeId = randomUUID();

    const startsAt = new Date(Date.now() + 86_400_000);
    await dataSource.query(
      `INSERT INTO "events"
         ("id", "name", "description", "venue", "starts_at", "ends_at")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        testEventId,
        'Integration Booking Event',
        'Integration test event for the booking transaction.',
        'Integration venue',
        startsAt,
        startsAt,
      ],
    );
    await dataSource.query(
      `INSERT INTO "events"
         ("id", "name", "description", "venue", "starts_at", "ends_at")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        otherEventId,
        'Integration Other Event',
        'Integration test event used for event mismatch checks.',
        'Integration venue',
        startsAt,
        startsAt,
      ],
    );
    await dataSource.query(
      `INSERT INTO "ticket_types"
         ("id", "name", "price", "total_seats", "available_seats", "event_id")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [testTicketTypeId, 'Integration Booking Ticket', 50, 10, 10, testEventId],
    );
    await dataSource.query(
      `INSERT INTO "ticket_types"
         ("id", "name", "price", "total_seats", "available_seats", "event_id")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [lastSeatTicketTypeId, 'Integration Last Seat', 75, 1, 1, testEventId],
    );
    await dataSource.query(
      `INSERT INTO "ticket_types"
         ("id", "name", "price", "total_seats", "available_seats", "event_id")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [sameKeyTicketTypeId, 'Integration Same Key', 60, 1, 1, testEventId],
    );
    await dataSource.query(
      `INSERT INTO "ticket_types"
         ("id", "name", "price", "total_seats", "available_seats", "event_id")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [soldOutTicketTypeId, 'Integration Sold Out', 25, 1, 0, testEventId],
    );
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query(`DELETE FROM "bookings" WHERE "idempotency_key" LIKE $1`, [
        `${bookingKeyPrefix}%`,
      ]);
      await dataSource.query(`DELETE FROM "users" WHERE "session_id" LIKE $1`, [
        `${sessionPrefix}%`,
      ]);

      const ticketTypeIds = [
        testTicketTypeId,
        lastSeatTicketTypeId,
        sameKeyTicketTypeId,
        soldOutTicketTypeId,
      ].filter(Boolean);
      if (ticketTypeIds.length > 0) {
        await dataSource.query(`DELETE FROM "ticket_types" WHERE "id" = ANY($1)`, [ticketTypeIds]);
      }

      const eventIds = [testEventId, otherEventId].filter(Boolean);
      if (eventIds.length > 0) {
        await dataSource.query(`DELETE FROM "events" WHERE "id" = ANY($1)`, [eventIds]);
      }
    }

    if (app) await app.close();
  });

  it('reports liveness', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health/live' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok', check: 'liveness' });
  });

  it('reports readiness using the database', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health/ready' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: 'ok',
      checks: { database: 'up' },
    });
  });

  it('initializes the TypeORM data source', () => {
    expect(dataSource.isInitialized).toBe(true);
    expect(dataSource.options.type).toBe('postgres');
  });

  it('lists events with nested ticket types', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/events' });
    expect(response.statusCode).toBe(200);

    const body = response.json();
    expect(Array.isArray(body)).toBe(true);
    for (const event of body) {
      expect(typeof event.id).toBe('string');
      expect(typeof event.name).toBe('string');
      expect(Array.isArray(event.ticketTypes)).toBe(true);
    }
  });

  it('upserts a browser-session user by session ID', async () => {
    const payload = {
      name: 'Session Test',
      email: 'session-test@example.com',
      sessionId: 'integration-browser-session',
    };

    const created = await app.inject({
      method: 'POST',
      url: '/api/users/session',
      payload,
    });
    expect(created.statusCode).toBe(200);
    const createdBody = created.json();
    expect(createdBody).toMatchObject({
      name: payload.name,
      email: payload.email,
      sessionId: payload.sessionId,
    });
    expect(typeof createdBody.id).toBe('string');

    const updated = await app.inject({
      method: 'POST',
      url: '/api/users/session',
      payload: { ...payload, name: 'Updated Session Test' },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({
      id: createdBody.id,
      name: 'Updated Session Test',
      email: payload.email,
      sessionId: payload.sessionId,
    });
  });

  it('rejects an email already linked to another browser session', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/users/session',
      payload: {
        name: 'Another Session',
        email: 'session-test@example.com',
        sessionId: 'integration-other-session',
      },
    });
    expect(response.statusCode).toBe(409);
  });

  it('validates the browser-session user before writing', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/users/session',
      payload: { name: '', email: 'not-an-email', sessionId: '' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('creates a booking, decrements inventory, and replays idempotently', async () => {
    const initial = await dataSource.query(
      `SELECT "available_seats" FROM "ticket_types" WHERE "id" = $1`,
      [testTicketTypeId],
    );
    const initialSeats = initial[0].available_seats as number;
    const payload = bookingPayload({ quantity: 2 });

    const created = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload,
    });
    expect(created.statusCode).toBe(201);
    const createdBody = created.json();
    expect(createdBody).toMatchObject({
      eventId: testEventId,
      ticketTypeId: testTicketTypeId,
      quantity: 2,
      status: 'confirmed',
      replayed: false,
    });
    expect(createdBody.unitPriceMinor).toBe(5000);
    expect(createdBody.remainingSeats).toBe(initialSeats - 2);
    expect(typeof createdBody.id).toBe('string');

    const afterCreate = await dataSource.query(
      `SELECT "available_seats" FROM "ticket_types" WHERE "id" = $1`,
      [testTicketTypeId],
    );
    expect(afterCreate[0].available_seats).toBe(initialSeats - 2);

    const replay = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload,
    });
    expect(replay.statusCode).toBe(201);
    expect(replay.json()).toMatchObject({
      id: createdBody.id,
      quantity: 2,
      replayed: true,
      unitPriceMinor: 5000,
    });

    const afterReplay = await dataSource.query(
      `SELECT "available_seats" FROM "ticket_types" WHERE "id" = $1`,
      [testTicketTypeId],
    );
    expect(afterReplay[0].available_seats).toBe(initialSeats - 2);

    const list = await app.inject({
      method: 'GET',
      url: `/api/bookings?sessionId=${encodeURIComponent(payload.customer.sessionId)}`,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createdBody.id,
          eventName: 'Integration Booking Event',
          ticketTypeName: 'Integration Booking Ticket',
          quantity: 2,
        }),
      ]),
    );
  });

  it('rejects an idempotency key reused with a different payload', async () => {
    const payload = bookingPayload({ quantity: 1 });
    const created = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload,
    });
    expect(created.statusCode).toBe(201);

    const conflict = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: { ...payload, quantity: 2 },
    });
    expect(conflict.statusCode).toBe(409);
  });

  it('rejects a ticket type that belongs to another event', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload({
        eventId: otherEventId,
        ticketTypeId: testTicketTypeId,
      }),
    });
    expect(response.statusCode).toBe(400);
  });

  it('rejects a sold-out ticket type', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: bookingPayload({ ticketTypeId: soldOutTicketTypeId }),
    });
    expect(response.statusCode).toBe(409);
  });

  it('prevents the last seat from being double-booked under concurrent requests', async () => {
    const first = bookingPayload({ ticketTypeId: lastSeatTicketTypeId });
    const second = bookingPayload({ ticketTypeId: lastSeatTicketTypeId });

    const [firstResponse, secondResponse] = await Promise.all([
      app.inject({ method: 'POST', url: '/api/bookings', payload: first }),
      app.inject({ method: 'POST', url: '/api/bookings', payload: second }),
    ]);

    const statuses = [firstResponse.statusCode, secondResponse.statusCode].sort(
      (left, right) => left - right,
    );
    expect(statuses).toEqual([201, 409]);

    const remaining = await dataSource.query(
      `SELECT "available_seats" FROM "ticket_types" WHERE "id" = $1`,
      [lastSeatTicketTypeId],
    );
    expect(remaining[0].available_seats).toBe(0);

    const count = await dataSource.query(
      `SELECT COUNT(*)::int AS "count" FROM "bookings" WHERE "ticket_type_id" = $1`,
      [lastSeatTicketTypeId],
    );
    expect(count[0].count).toBe(1);
  });

  it('replays a concurrent request with the same idempotency key', async () => {
    const payload = bookingPayload({ ticketTypeId: sameKeyTicketTypeId });

    const responses = await Promise.all([
      app.inject({ method: 'POST', url: '/api/bookings', payload }),
      app.inject({ method: 'POST', url: '/api/bookings', payload }),
    ]);

    expect(responses.map((response) => response.statusCode)).toEqual([201, 201]);
    const bodies = responses.map((response) => response.json());
    expect(new Set(bodies.map((body) => body.id)).size).toBe(1);
    expect(bodies.map((body) => body.replayed).sort()).toEqual([false, true]);

    const remaining = await dataSource.query(
      `SELECT "available_seats" FROM "ticket_types" WHERE "id" = $1`,
      [sameKeyTicketTypeId],
    );
    expect(remaining[0].available_seats).toBe(0);

    const count = await dataSource.query(
      `SELECT COUNT(*)::int AS "count" FROM "bookings" WHERE "ticket_type_id" = $1`,
      [sameKeyTicketTypeId],
    );
    expect(count[0].count).toBe(1);
  });

  it('requires a session ID for the booking list', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/bookings' });
    expect(response.statusCode).toBe(400);
  });

  it('validates customer identity before the booking transaction', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        eventId: 'event-1',
        ticketTypeId: 'ticket-1',
        quantity: 1,
        idempotencyKey: 'invalid-customer-key',
        customer: {
          name: '',
          email: 'not-an-email',
          sessionId: '',
        },
      },
    });
    expect(response.statusCode).toBe(400);
  });
});
