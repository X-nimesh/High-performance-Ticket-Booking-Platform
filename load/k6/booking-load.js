import http from 'k6/http';
import { check } from 'k6';
import { Counter, Rate } from 'k6/metrics';

const apiUrls = (__ENV.API_URLS || __ENV.API_URL || 'http://localhost:3000')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const success = new Counter('booking_success_responses');
const inventoryConflict = new Counter('booking_inventory_conflict_responses');
const businessFailure = new Counter('booking_business_failure_responses');
const unexpectedError = new Counter('booking_unexpected_error_responses');
const accepted = new Rate('booking_accepted_rate');

export const options = {
  scenarios: {
    booking: {
      executor: 'constant-arrival-rate',
      rate: Number(__ENV.RATE || 20),
      timeUnit: '1s',
      duration: __ENV.DURATION || '2m',
      preAllocatedVUs: Number(__ENV.PRE_ALLOCATED_VUS || 30),
      maxVUs: Number(__ENV.MAX_VUS || 100),
      gracefulStop: '10s',
    },
  },
  // Thresholds are diagnostic. They are not SLO verification and are not a substitute
  // for the human-owned concurrency/correctness tests.
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

function baseUrlForVu() {
  return apiUrls[(__VU - 1) % apiUrls.length];
}

export default function bookingWorkload() {
  const baseUrl = baseUrlForVu();
  const payload = JSON.stringify({
    eventId: __ENV.EVENT_ID || 'load-event',
    ticketTypeId: __ENV.TICKET_TYPE_ID || 'load-ticket',
    quantity: 1,
    // Unique per attempt so the workload does not accidentally become an
    // idempotency-hit benchmark. This value never becomes a metric label.
    idempotencyKey: `${__VU}-${__ITER}-${Date.now()}`,
    customer: {
      name: 'k6 booking workload',
      email: 'k6-booking@example.invalid',
      sessionId: `k6-${__VU}-${__ITER}`,
    },
  });

  const response = http.post(`${baseUrl}/api/bookings`, payload, {
    headers: {
      'Content-Type': 'application/json',
      'X-Request-Id': `k6-${__VU}-${__ITER}`,
    },
    tags: { endpoint: 'create_booking' },
  });

  const ok = response.status >= 200 && response.status < 300;
  accepted.add(ok);

  if (ok) {
    success.add(1);
  } else if (response.status === 409) {
    inventoryConflict.add(1);
  } else if (response.status >= 400 && response.status < 500) {
    businessFailure.add(1);
  } else {
    unexpectedError.add(1);
  }

  check(response, {
    'booking response is not a server failure': (r) => r.status < 500,
    'booking response has JSON body': (r) =>
      (r.headers['Content-Type'] || '').includes('application/json'),
  });
}
