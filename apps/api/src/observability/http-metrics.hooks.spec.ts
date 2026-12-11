import type { FastifyRequest } from 'fastify';
import { routeLabel } from './http-metrics.hooks';

describe('routeLabel', () => {
  it('uses the matched Fastify route template', () => {
    const request = { routeOptions: { url: '/api/bookings/:id' } } as unknown as FastifyRequest;
    expect(routeLabel(request)).toBe('/api/bookings/:id');
  });

  it('groups unmatched requests instead of recording a raw URL', () => {
    const request = { url: '/api/unknown/123456' } as unknown as FastifyRequest;
    expect(routeLabel(request)).toBe('unmatched');
  });
});
