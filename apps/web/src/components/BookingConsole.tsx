import { useEffect, useState, type FormEvent } from 'react';
import {
  bookingSummariesFromBody,
  bookingSummaryFromBody,
  eventOptionsFromBody,
  getBookings,
  getEvents,
  messageFromBody,
  newId,
  requestJson,
  upsertUserSession,
  type BookingAttempt,
  type BookingCustomer,
  type BookingSummary,
  type EventOption,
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
    errors.eventId = 'Select an event.';
  }
  if (!form.ticketTypeId.trim()) {
    errors.ticketTypeId = 'Select a ticket type.';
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

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

const USD_PRICE_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatPrice(value: string | number): string {
  const price = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(price) ? USD_PRICE_FORMATTER.format(price) : String(value);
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
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [eventsRequest, setEventsRequest] = useState(0);
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(() => initialCustomer !== null);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [bookingsRequest, setBookingsRequest] = useState(0);
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<BookingAttempt[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selected = attempts.find((attempt) => attempt.id === selectedId) ?? attempts[0] ?? null;
  const selectedEvent = events.find((event) => event.id === form.eventId) ?? null;
  const selectedTicketTypes = selectedEvent?.ticketTypes ?? [];
  const showIdentitySummary = customer !== null && !editingIdentity;
  const bookingsSessionId = customer?.sessionId ?? null;

  useEffect(() => {
    let cancelled = false;

    void getEvents().then((result) => {
      if (cancelled) return;

      setEventsLoading(false);

      if (!result.ok) {
        setEvents([]);
        setEventsError(
          messageFromBody(result.body) ??
            `Could not load events (${result.status ?? result.statusText}).`,
        );
        return;
      }

      const parsed = eventOptionsFromBody(result.body);
      if (!parsed) {
        setEvents([]);
        setEventsError('The events endpoint returned an unexpected response shape.');
        return;
      }

      setEvents(parsed);
      setForm((previous) => {
        const currentEvent = parsed.find((event) => event.id === previous.eventId);
        if (currentEvent) {
          const currentTicketType = currentEvent.ticketTypes.find(
            (ticketType) => ticketType.id === previous.ticketTypeId,
          );
          if (currentTicketType && currentTicketType.availableSeats > 0) return previous;

          const firstTicketType = currentEvent.ticketTypes.find(
            (ticketType) => ticketType.availableSeats > 0,
          );
          return {
            ...previous,
            ticketTypeId: firstTicketType?.id ?? '',
          };
        }

        const firstEvent =
          parsed.find((event) =>
            event.ticketTypes.some((ticketType) => ticketType.availableSeats > 0),
          ) ?? parsed[0];
        const firstTicketType = firstEvent?.ticketTypes.find(
          (ticketType) => ticketType.availableSeats > 0,
        );

        return {
          ...previous,
          eventId: firstEvent?.id ?? '',
          ticketTypeId: firstTicketType?.id ?? '',
        };
      });
    });

    return () => {
      cancelled = true;
    };
  }, [eventsRequest]);

  useEffect(() => {
    if (!bookingsSessionId) return;

    let cancelled = false;

    void getBookings(bookingsSessionId).then((result) => {
      if (cancelled) return;

      setBookingsLoading(false);

      if (!result.ok) {
        setBookings([]);
        setBookingsError(
          messageFromBody(result.body) ??
            `Could not load bookings (${result.status ?? result.statusText}).`,
        );
        return;
      }

      const parsed = bookingSummariesFromBody(result.body);
      if (!parsed) {
        setBookings([]);
        setBookingsError('The bookings endpoint returned an unexpected response shape.');
        return;
      }

      setBookings(parsed);
    });

    return () => {
      cancelled = true;
    };
  }, [bookingsSessionId, bookingsRequest]);

  function reloadEvents() {
    setEventsLoading(true);
    setEventsError(null);
    setEventsRequest((request) => request + 1);
  }

  function updateField(field: keyof FormState, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function handleEventChange(eventId: string) {
    const nextEvent = events.find((event) => event.id === eventId) ?? null;
    const nextTicketType = nextEvent?.ticketTypes.find(
      (ticketType) => ticketType.availableSeats > 0,
    );

    setForm((previous) => ({
      ...previous,
      eventId,
      ticketTypeId: nextTicketType?.id ?? '',
    }));
    setErrors((previous) => {
      const next = { ...previous };
      delete next.eventId;
      delete next.ticketTypeId;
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
    if (!customer) {
      setBookingsLoading(true);
      setBookingsError(null);
    }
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
    setBookings([]);
    setBookingsLoading(false);
    setBookingsError(null);
    setBookingNotice(null);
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
    setBookingNotice(null);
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
      const summary = bookingSummaryFromBody(result.body);
      if (summary) {
        setBookingNotice(
          summary.replayed
            ? `Existing booking returned. ${summary.remainingSeats} seat(s) left for ${summary.ticketTypeName}.`
            : `Booking ${summary.status}. ${summary.remainingSeats} seat(s) left for ${summary.ticketTypeName}.`,
        );
      } else {
        setBookingNotice('The booking request was accepted.');
      }

      setForm((previous) => ({ ...previous, idempotencyKey: newId('booking-') }));
      reloadEvents();
      setBookingsLoading(true);
      setBookingsError(null);
      setBookingsRequest((request) => request + 1);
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
              <p className="eyebrow">Step 2 · Live event catalogue</p>
              <h2 id="booking-title">Create a booking request</h2>
            </div>
            <span className="endpoint-pill">
              <span className="method">POST</span>
              /api/bookings
            </span>
          </div>

          <p className="card-intro">
            Submitting as <strong>{customer.name}</strong> ({customer.email}). Options come from{' '}
            <code>GET /api/events</code>, and each event carries its own ticket types. The API
            writes the booking and inventory update in one PostgreSQL transaction.
          </p>

          {eventsLoading ? (
            <p className="field-hint" role="status">
              Loading events from <code>/api/events</code>…
            </p>
          ) : null}

          {eventsError ? (
            <div className="callout callout-error" role="alert">
              <strong>Events could not be loaded</strong>
              <p>{eventsError}</p>
              <button
                type="button"
                className="button button-secondary button-compact"
                onClick={reloadEvents}
              >
                Retry events
              </button>
            </div>
          ) : null}

          {!eventsLoading && !eventsError && events.length === 0 ? (
            <div className="callout callout-warn" role="status">
              <strong>No events available</strong>
              <p>
                Seed local demo data with <code>ALLOW_DB_SEED=true pnpm seed</code>.
              </p>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} noValidate aria-busy={submitting}>
            <div className="field-grid">
              <label className="field">
                <span className="field-label">Event</span>
                <select
                  value={form.eventId}
                  onChange={(event) => handleEventChange(event.target.value)}
                  disabled={eventsLoading || events.length === 0}
                  aria-invalid={Boolean(errors.eventId)}
                  aria-describedby={errors.eventId ? 'event-id-error' : 'event-id-hint'}
                >
                  <option value="">{eventsLoading ? 'Loading events…' : 'Select an event'}</option>
                  {events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.name} — {formatDateTime(event.startsAt)}
                    </option>
                  ))}
                </select>
                {errors.eventId ? (
                  <span className="field-error" id="event-id-error">
                    {errors.eventId}
                  </span>
                ) : selectedEvent ? (
                  <span className="field-hint" id="event-id-hint">
                    {selectedEvent.venue ?? 'Venue not set'} ·{' '}
                    {formatDateTime(selectedEvent.startsAt)}
                  </span>
                ) : (
                  <span className="field-hint" id="event-id-hint">
                    Loaded from <code>GET /api/events</code>.
                  </span>
                )}
              </label>

              <label className="field">
                <span className="field-label">Ticket type (USD)</span>
                <select
                  value={form.ticketTypeId}
                  onChange={(event) => updateField('ticketTypeId', event.target.value)}
                  disabled={!selectedEvent || selectedTicketTypes.length === 0}
                  aria-invalid={Boolean(errors.ticketTypeId)}
                  aria-describedby={
                    errors.ticketTypeId ? 'ticket-type-id-error' : 'ticket-type-id-hint'
                  }
                >
                  <option value="">
                    {selectedEvent ? 'Select a ticket type' : 'Select an event first'}
                  </option>
                  {selectedTicketTypes.map((ticketType) => (
                    <option
                      key={ticketType.id}
                      value={ticketType.id}
                      disabled={ticketType.availableSeats <= 0}
                    >
                      {ticketType.name} — {formatPrice(ticketType.price)} ·{' '}
                      {ticketType.availableSeats} left
                    </option>
                  ))}
                </select>
                {errors.ticketTypeId ? (
                  <span className="field-error" id="ticket-type-id-error">
                    {errors.ticketTypeId}
                  </span>
                ) : selectedEvent && selectedTicketTypes.length === 0 ? (
                  <span className="field-hint" id="ticket-type-id-hint">
                    This event has no ticket types.
                  </span>
                ) : selectedEvent &&
                  selectedTicketTypes.every((ticketType) => ticketType.availableSeats <= 0) ? (
                  <span className="field-hint" id="ticket-type-id-hint">
                    All ticket types for this event are sold out.
                  </span>
                ) : (
                  <span className="field-hint" id="ticket-type-id-hint">
                    Ticket types come from the selected event.
                  </span>
                )}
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
                    Sent to the API. Replaying the same key with the same payload returns the
                    existing booking without taking more seats.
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

          {bookingNotice ? (
            <div className="callout callout-ok" role="status">
              <strong>{bookingNotice}</strong>
            </div>
          ) : null}
        </section>
      ) : null}

      <ResponsePanel attempt={selected} />

      {customer ? (
        <section className="card history-card" id="bookings" aria-labelledby="bookings-title">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Saved on the server</p>
              <h2 id="bookings-title">Your bookings</h2>
            </div>
            <span className="muted-label">{bookings.length} shown</span>
          </div>

          {bookingsLoading ? (
            <p className="empty-copy" role="status">
              Loading bookings for this browser session…
            </p>
          ) : null}

          {bookingsError ? (
            <div className="callout callout-error" role="alert">
              <strong>Bookings could not be loaded</strong>
              <p>{bookingsError}</p>
            </div>
          ) : null}

          {!bookingsLoading && !bookingsError && bookings.length === 0 ? (
            <p className="empty-copy">No bookings are stored for this browser session yet.</p>
          ) : null}

          {bookings.length > 0 ? (
            <ul className="booking-list">
              {bookings.map((booking) => (
                <li className="booking-row" key={booking.id}>
                  <StatusBadge tone={booking.status === 'confirmed' ? 'ok' : 'warn'}>
                    {booking.status}
                  </StatusBadge>
                  <div className="booking-main">
                    <strong>{booking.eventName ?? 'Event'}</strong>
                    <span>
                      {booking.ticketTypeName} × {booking.quantity} ·{' '}
                      {formatPrice(booking.unitPriceMinor / 100)} each
                    </span>
                  </div>
                  <div className="booking-meta">
                    <code>{booking.id}</code>
                    <span>
                      {booking.createdAt
                        ? formatDateTime(booking.createdAt)
                        : 'Timestamp unavailable'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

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
