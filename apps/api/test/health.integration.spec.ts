import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-application';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const describeWithDatabase = hasDatabase ? describe : describe.skip;

describeWithDatabase('API integration (requires PostgreSQL)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter({ trustProxy: true }),
      { logger: false, abortOnError: false },
    );
    await configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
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
    const dataSource = app.get(DataSource);
    expect(dataSource.isInitialized).toBe(true);
    expect(dataSource.options.type).toBe('postgres');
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

  it('keeps the booking engine explicitly unimplemented', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: {
        eventId: 'event-1',
        ticketTypeId: 'ticket-1',
        quantity: 1,
        idempotencyKey: 'integration-test-key',
        customer: {
          name: 'Integration Test',
          email: 'integration@example.com',
          sessionId: 'integration-session',
        },
      },
    });
    expect(response.statusCode).toBe(501);
  });

  it('validates customer identity before the booking engine', async () => {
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
