import { formatBody, messageFromBody, type BookingAttempt } from '../api';
import { toneForStatus, type Tone } from '../status';
import { StatusBadge } from './StatusBadge';

function outcomeFor(result: BookingAttempt['result']): {
  tone: Tone;
  title: string;
  detail: string;
} {
  const message = messageFromBody(result.body);

  if (result.status === null) {
    return {
      tone: 'error',
      title: result.statusText,
      detail:
        'The browser could not complete the request. Check that the API is running and CORS allows this origin.',
    };
  }

  if (result.status >= 200 && result.status < 300) {
    return {
      tone: 'ok',
      title: 'Booking accepted',
      detail:
        'The API returned a success status. Validate the response against the human-owned booking contract and inventory invariant before trusting it.',
    };
  }

  if (result.status === 501) {
    return {
      tone: 'warn',
      title: 'Booking engine reserved',
      detail:
        message ??
        'The API contract is live, but the booking transaction is intentionally unimplemented. This is the expected scaffold response.',
    };
  }

  if (result.status === 409) {
    return {
      tone: 'warn',
      title: 'Inventory or idempotency conflict',
      detail:
        message ??
        'The request reached the booking boundary but conflicts with existing state. The final conflict semantics are human-owned.',
    };
  }

  if (result.status === 429) {
    return {
      tone: 'warn',
      title: 'Rate limited',
      detail: message ?? 'The API rejected this request because the per-IP rate limit was reached.',
    };
  }

  if (result.status === 400 || result.status === 422) {
    return {
      tone: 'warn',
      title: 'Request rejected',
      detail: message ?? 'The request failed validation at the API boundary.',
    };
  }

  if (result.status === 401 || result.status === 403) {
    return {
      tone: 'error',
      title: 'Not authorised',
      detail: message ?? 'The API rejected the request credentials.',
    };
  }

  if (result.status === 404) {
    return {
      tone: 'error',
      title: 'Endpoint not found',
      detail: message ?? 'The requested API route does not exist on this deployment.',
    };
  }

  if (result.status >= 500) {
    return {
      tone: 'error',
      title: 'Server error',
      detail:
        message ??
        'The API returned a server error. Inspect structured logs and metrics before retrying.',
    };
  }

  return {
    tone: 'neutral',
    title: result.statusText,
    detail: message ?? 'The API returned an unexpected response.',
  };
}

export function ResponsePanel({ attempt }: { attempt: BookingAttempt | null }) {
  if (!attempt) {
    return (
      <section className="card response-card" aria-live="polite">
        <div className="empty-state">
          <span className="empty-mark" aria-hidden="true">
            →
          </span>
          <h2>No request yet</h2>
          <p>
            Submit the form to inspect the real HTTP status, latency, request ID, and body. Nothing
            is mocked or converted into a fake success.
          </p>
        </div>
      </section>
    );
  }

  const outcome = outcomeFor(attempt.result);
  const requestId = attempt.result.requestId ?? attempt.requestId;

  return (
    <section className="card response-card" aria-live="polite">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Latest exchange</p>
          <h2>Request result</h2>
        </div>
        <StatusBadge tone={toneForStatus(attempt.result.status)}>
          {attempt.result.status ?? 'Network'}
        </StatusBadge>
      </div>

      <div className={`callout callout-${outcome.tone}`} role="status">
        <strong>{outcome.title}</strong>
        <p>{outcome.detail}</p>
      </div>

      <dl className="exchange-grid">
        <div>
          <dt>Method</dt>
          <dd>
            <code>POST</code>
          </dd>
        </div>
        <div>
          <dt>Path</dt>
          <dd>
            <code>/api/bookings</code>
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{attempt.result.status ?? 'No response'}</dd>
        </div>
        <div>
          <dt>Latency</dt>
          <dd>{attempt.result.durationMs} ms</dd>
        </div>
        <div>
          <dt>Request ID</dt>
          <dd className="truncate" title={requestId}>
            <code>{requestId}</code>
          </dd>
        </div>
        <div>
          <dt>Sent at</dt>
          <dd>{new Date(attempt.at).toLocaleTimeString()}</dd>
        </div>
      </dl>

      {attempt.result.status === 501 ? (
        <div className="callout callout-warn">
          <strong>Expected in this scaffold</strong>
          <p>
            The UI is complete, but the server-side transaction is reserved. Nimesh owns the schema,
            locking, idempotency, and inventory mutation in{' '}
            <code>apps/api/src/modules/bookings/bookings.service.ts</code>.
          </p>
        </div>
      ) : null}

      <details className="disclosure" open>
        <summary>Response body</summary>
        <pre>{formatBody(attempt.result.body)}</pre>
      </details>

      <details className="disclosure">
        <summary>Request payload</summary>
        <pre>{JSON.stringify(attempt.payload, null, 2)}</pre>
      </details>
    </section>
  );
}
