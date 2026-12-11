import http from 'k6/http';
import { check } from 'k6';

const apiUrls = (__ENV.API_URLS || __ENV.API_URL || 'http://localhost:3000')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

export const options = {
  scenarios: {
    readiness: {
      executor: 'constant-arrival-rate',
      rate: Number(__ENV.RATE || 20),
      timeUnit: '1s',
      duration: __ENV.DURATION || '1m',
      preAllocatedVUs: Number(__ENV.PRE_ALLOCATED_VUS || 20),
      maxVUs: Number(__ENV.MAX_VUS || 60),
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<200'],
  },
};

export default function readinessWorkload() {
  const baseUrl = apiUrls[(__VU - 1) % apiUrls.length];
  const response = http.get(`${baseUrl}/api/health/ready`, {
    tags: { endpoint: 'readiness' },
  });
  check(response, { 'readiness is 200': (r) => r.status === 200 });
}
