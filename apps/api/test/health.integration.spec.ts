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

  it('serves Prometheus metrics with bounded labels', async () => {
    await app.inject({ method: 'GET', url: '/api/health/live' });
    const response = await app.inject({ method: 'GET', url: '/api/metrics' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.body).toContain('http_requests_total');
    expect(response.body).not.toContain('idempotencyKey');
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
