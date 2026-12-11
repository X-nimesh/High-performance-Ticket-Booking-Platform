import { useState, type FormEvent } from 'react';
import { newId, requestJson, type BookingAttempt } from '../api';
import { toneForStatus } from '../status';
import { ResponsePanel } from './ResponsePanel';
import { StatusBadge } from './StatusBadge';

type FormState = {
  eventId: string;
  ticketTypeId: string;
  quantity: string;
  idempotencyKey: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

function initialForm(): FormState {
  return {
    eventId: '',
    ticketTypeId: '',
    quantity: '1',
    idempotencyKey: newId('booking-'),
  };
}

function validate(form: FormState): FieldErrors {
  const errors: FieldErrors = {};

  if (!form.eventId.trim()) {
    errors.eventId = 'Event ID is required.';
  }
  if (!form.ticketTypeId.trim()) {
    errors.ticketTypeId = 'Ticket type ID is required.';
  }

  const quantity = Number(form.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    errors.quantity = 'Enter a whole number of at least 1.';
  }

  if (!form.idempotencyKey.trim()) {
    errors.idempotencyKey = 'An idempotency key is required.';
  }

  return errors;
}

export function BookingConsole() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [attempts, setAttempts] = useState<BookingAttempt[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selected = attempts.find((attempt) => attempt.id === selectedId) ?? attempts[0] ?? null;

  function updateField(field: keyof FormState, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      eventId: form.eventId.trim(),
      ticketTypeId: form.ticketTypeId.trim(),
      quantity: Number(form.quantity),
      idempotencyKey: form.idempotencyKey.trim(),
    };
    const requestId = newId('web-');

    setSubmitting(true);
    const result = await requestJson(
      '/api/bookings',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-Id': requestId,
        },
        body: JSON.stringify(payload),
      },
      15_000,
    );

    const attempt: BookingAttempt = {
      id: newId('attempt-'),
      at: new Date().toISOString(),
      requestId,
      payload,
      result,
    };

    setAttempts((previous) => [attempt, ...previous].slice(0, 6));
    setSelectedId(attempt.id);
    setSubmitting(false);

    if (result.ok) {
      setForm((previous) => ({ ...previous, idempotencyKey: newId('booking-') }));
    }
  }

  return (
    <>
      <section className="card booking-card" id="book" aria-labelledby="booking-title">
        <div className="card-heading">
          <div>
            <p className="eyebrow">API contract</p>
            <h2 id="booking-title">Create a booking request</h2>
          </div>
          <span className="endpoint-pill">
            <span className="method">POST</span>
            /api/bookings
          </span>
        </div>

        <p className="card-intro">
          This form exercises the real endpoint with transport validation. The server intentionally
          returns <code>501</code> until the human-owned transaction exists.
        </p>

        <form onSubmit={handleSubmit} noValidate aria-busy={submitting}>
          <div className="field-grid">
            <label className="field">
              <span className="field-label">Event ID</span>
              <input
                value={form.eventId}
                onChange={(event) => updateField('eventId', event.target.value)}
                placeholder="evt_demo"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(errors.eventId)}
                aria-describedby={errors.eventId ? 'event-id-error' : undefined}
              />
              {errors.eventId ? (
                <span className="field-error" id="event-id-error">
                  {errors.eventId}
                </span>
              ) : null}
            </label>

            <label className="field">
              <span className="field-label">Ticket type ID</span>
              <input
                value={form.ticketTypeId}
                onChange={(event) => updateField('ticketTypeId', event.target.value)}
                placeholder="ticket_standard"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(errors.ticketTypeId)}
                aria-describedby={errors.ticketTypeId ? 'ticket-type-id-error' : undefined}
              />
              {errors.ticketTypeId ? (
                <span className="field-error" id="ticket-type-id-error">
                  {errors.ticketTypeId}
                </span>
              ) : null}
            </label>

            <label className="field field-compact">
              <span className="field-label">Quantity</span>
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={form.quantity}
                onChange={(event) => updateField('quantity', event.target.value)}
                aria-invalid={Boolean(errors.quantity)}
                aria-describedby={errors.quantity ? 'quantity-error' : undefined}
              />
              {errors.quantity ? (
                <span className="field-error" id="quantity-error">
                  {errors.quantity}
                </span>
              ) : null}
            </label>

            <div className="field field-key">
              <label className="field-label" htmlFor="idempotency-key">
                Idempotency key
              </label>
              <div className="input-with-action">
                <input
                  id="idempotency-key"
                  value={form.idempotencyKey}
                  onChange={(event) => updateField('idempotencyKey', event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.idempotencyKey)}
                  aria-describedby={
                    errors.idempotencyKey ? 'idempotency-key-error' : 'idempotency-key-hint'
                  }
                />
                <button
                  type="button"
                  className="button button-secondary button-compact"
                  onClick={() => updateField('idempotencyKey', newId('booking-'))}
                >
                  Regenerate
                </button>
              </div>
              {errors.idempotencyKey ? (
                <span className="field-error" id="idempotency-key-error">
                  {errors.idempotencyKey}
                </span>
              ) : (
                <span className="field-hint" id="idempotency-key-hint">
                  Sent to the API, redacted from server logs, and never used as a metric label.
                </span>
              )}
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="button button-primary" disabled={submitting}>
              {submitting ? 'Sending request…' : 'Send booking request'}
            </button>
            <p className="form-note">
              The UI does not simulate success. The response below is the actual HTTP result.
            </p>
          </div>
        </form>
      </section>

      <ResponsePanel attempt={selected} />

      <section className="card history-card" aria-labelledby="history-title">
        <div className="card-heading">
          <div>
            <p className="eyebrow">This browser session</p>
            <h2 id="history-title">Recent attempts</h2>
          </div>
          <span className="muted-label">{attempts.length} / 6</span>
        </div>

        {attempts.length === 0 ? (
          <p className="empty-copy">
            No attempts yet. The history is kept in memory only and is never presented as
            server-side booking data.
          </p>
        ) : (
          <ul className="history-list">
            {attempts.map((attempt) => (
              <li key={attempt.id}>
                <button
                  type="button"
                  className={`history-row ${attempt.id === selected?.id ? 'is-selected' : ''}`}
                  onClick={() => setSelectedId(attempt.id)}
                >
                  <StatusBadge tone={toneForStatus(attempt.result.status)}>
                    {attempt.result.status ?? 'Network'}
                  </StatusBadge>
                  <span className="history-time">{new Date(attempt.at).toLocaleTimeString()}</span>
                  <span className="history-duration">{attempt.result.durationMs} ms</span>
                  <code className="history-id">{attempt.requestId}</code>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
