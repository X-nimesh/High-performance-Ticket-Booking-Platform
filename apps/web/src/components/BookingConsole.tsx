import { useState, type FormEvent } from 'react';
import {
  messageFromBody,
  newId,
  requestJson,
  upsertUserSession,
  type BookingAttempt,
  type BookingCustomer,
} from '../api';
import {
  clearBookingCustomer,
  getBookingSessionId,
  loadBookingCustomer,
  saveBookingCustomer,
} from '../bookingSession';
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

type IdentityState = {
  name: string;
  email: string;
};

type IdentityErrors = Partial<Record<keyof IdentityState, string>>;

const MAX_NAME_LENGTH = 120;
const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initialForm(): FormState {
  return {
    eventId: '',
    ticketTypeId: '',
    quantity: '1',
    idempotencyKey: newId('booking-'),
  };
}

function identityFromCustomer(customer: BookingCustomer | null): IdentityState {
  return {
    name: customer?.name ?? '',
    email: customer?.email ?? '',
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

function validateIdentity(identity: IdentityState): IdentityErrors {
  const errors: IdentityErrors = {};
  const name = identity.name.trim();
  const email = identity.email.trim();

  if (!name) {
    errors.name = 'Your name is required.';
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Keep your name under ${MAX_NAME_LENGTH} characters.`;
  }

  if (!email) {
    errors.email = 'Your email is required.';
  } else if (email.length > MAX_EMAIL_LENGTH) {
    errors.email = `Keep your email under ${MAX_EMAIL_LENGTH} characters.`;
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  return errors;
}

export function BookingConsole() {
  const [initialCustomer] = useState<BookingCustomer | null>(() => loadBookingCustomer());
  const [customer, setCustomer] = useState<BookingCustomer | null>(initialCustomer);
  const [identity, setIdentity] = useState<IdentityState>(() =>
    identityFromCustomer(initialCustomer),
  );
  const [identityErrors, setIdentityErrors] = useState<IdentityErrors>({});
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [editingIdentity, setEditingIdentity] = useState(() => initialCustomer === null);
  const [sessionId] = useState(() => initialCustomer?.sessionId ?? getBookingSessionId());

  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [attempts, setAttempts] = useState<BookingAttempt[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selected = attempts.find((attempt) => attempt.id === selectedId) ?? attempts[0] ?? null;
  const showIdentitySummary = customer !== null && !editingIdentity;

  function updateField(field: keyof FormState, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function updateIdentity(field: keyof IdentityState, value: string) {
    setIdentity((previous) => ({ ...previous, [field]: value }));
    setIdentityError(null);
    setIdentityErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  async function handleIdentitySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateIdentity(identity);
    setIdentityErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const nextCustomer: BookingCustomer = {
      name: identity.name.trim(),
      email: identity.email.trim(),
      sessionId,
    };

    setSavingIdentity(true);
    setIdentityError(null);
    const result = await upsertUserSession(nextCustomer);
    setSavingIdentity(false);

    if (!result.ok) {
      setIdentityError(
        messageFromBody(result.body) ??
          `Could not save the session (${result.status ?? result.statusText}).`,
      );
      return;
    }

    saveBookingCustomer(nextCustomer);
    setCustomer(nextCustomer);
    setIdentity(identityFromCustomer(nextCustomer));
    setEditingIdentity(false);
  }

  function handleEditIdentity() {
    setIdentity(identityFromCustomer(customer));
    setIdentityErrors({});
    setIdentityError(null);
    setEditingIdentity(true);
  }

  function handleForgetIdentity() {
    clearBookingCustomer();
    setCustomer(null);
    setIdentity({ name: '', email: '' });
    setIdentityErrors({});
    setIdentityError(null);
    setEditingIdentity(true);
    setAttempts([]);
    setSelectedId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!customer) {
      setEditingIdentity(true);
      return;
    }

    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      eventId: form.eventId.trim(),
      ticketTypeId: form.ticketTypeId.trim(),
      quantity: Number(form.quantity),
      idempotencyKey: form.idempotencyKey.trim(),
      customer,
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
      <section className="card identity-card" id="book" aria-labelledby="identity-title">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Step 1 · Saved browser session</p>
            <h2 id="identity-title">{showIdentitySummary ? 'Booking as' : 'Who is booking?'}</h2>
          </div>
          <span className="session-pill">
            <span className="session-dot" aria-hidden="true" />
            Local storage
          </span>
        </div>

        {showIdentitySummary ? (
          <>
            <div className="identity-summary">
              <div>
                <span className="identity-label">Name</span>
                <strong>{customer.name}</strong>
              </div>
              <div>
                <span className="identity-label">Email</span>
                <strong>{customer.email}</strong>
              </div>
              <div>
                <span className="identity-label">Browser session</span>
                <code title={customer.sessionId}>{customer.sessionId}</code>
              </div>
            </div>

            <div className="identity-actions">
              <button
                type="button"
                className="button button-secondary button-compact"
                onClick={handleEditIdentity}
              >
                Change details
              </button>
              <button
                type="button"
                className="button button-ghost button-compact"
                onClick={handleForgetIdentity}
              >
                Forget details
              </button>
              <p className="form-note">
                Name, email, and session ID are saved in this browser&apos;s{' '}
                <code>localStorage</code> and upserted through <code>/api/users/session</code>. They
                are not authentication.
              </p>
            </div>
          </>
        ) : (
          <form onSubmit={handleIdentitySubmit} noValidate aria-busy={savingIdentity}>
            <p className="card-intro">
              Add the customer details before creating a booking request. They are saved in this
              browser and upserted to the API users table.
            </p>

            <div className="field-grid identity-fields">
              <label className="field">
                <span className="field-label">Full name</span>
                <input
                  value={identity.name}
                  onChange={(event) => updateIdentity('name', event.target.value)}
                  placeholder="Nimesh Shrestha"
                  autoComplete="name"
                  maxLength={MAX_NAME_LENGTH}
                  aria-invalid={Boolean(identityErrors.name)}
                  aria-describedby={identityErrors.name ? 'identity-name-error' : undefined}
                />
                {identityErrors.name ? (
                  <span className="field-error" id="identity-name-error">
                    {identityErrors.name}
                  </span>
                ) : null}
              </label>

              <label className="field">
                <span className="field-label">Email</span>
                <input
                  type="email"
                  inputMode="email"
                  value={identity.email}
                  onChange={(event) => updateIdentity('email', event.target.value)}
                  placeholder="nimesh@example.com"
                  autoComplete="email"
                  maxLength={MAX_EMAIL_LENGTH}
                  aria-invalid={Boolean(identityErrors.email)}
                  aria-describedby={identityErrors.email ? 'identity-email-error' : undefined}
                />
                {identityErrors.email ? (
                  <span className="field-error" id="identity-email-error">
                    {identityErrors.email}
                  </span>
                ) : null}
              </label>
            </div>

            <div className="form-actions">
              <button type="submit" className="button button-primary" disabled={savingIdentity}>
                {savingIdentity ? 'Saving session…' : 'Continue to booking'}
              </button>
              {customer ? (
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={() => setEditingIdentity(false)}
                  disabled={savingIdentity}
                >
                  Cancel
                </button>
              ) : null}
              <p className="form-note">
                These details are not an account and are not trusted as authentication. They stay in
                this browser until you clear them.
              </p>
            </div>

            {identityError ? (
              <div className="callout callout-error" role="alert">
                <strong>Session was not saved</strong>
                <p>{identityError}</p>
              </div>
            ) : null}
          </form>
        )}
      </section>

      {customer ? (
        <section className="card booking-card" aria-labelledby="booking-title">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Step 2 · API contract</p>
              <h2 id="booking-title">Create a booking request</h2>
            </div>
            <span className="endpoint-pill">
              <span className="method">POST</span>
              /api/bookings
            </span>
          </div>

          <p className="card-intro">
            Submitting as <strong>{customer.name}</strong> ({customer.email}). This form exercises
            the real endpoint with transport validation. The server intentionally returns{' '}
            <code>501</code> until the human-owned transaction exists.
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
                    Sent to the API. The human-owned booking transaction decides how it is stored.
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
      ) : null}

      <ResponsePanel attempt={selected} />

      <section className="card history-card" aria-labelledby="history-title">
        <div className="card-heading">
          <div>
            <p className="eyebrow">This browser</p>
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
