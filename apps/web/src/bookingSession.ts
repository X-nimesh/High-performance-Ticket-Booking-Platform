import { newId, type BookingCustomer } from './api';

const CUSTOMER_KEY = 'techkraft.booking.customer.v1';
const SESSION_KEY = 'techkraft.booking.session.v1';

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function read(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    storage()?.setItem(key, value);
  } catch {
    // sessionStorage can be unavailable in hardened/private browser modes.
  }
}

function remove(key: string): void {
  try {
    storage()?.removeItem(key);
  } catch {
    // Ignore storage access failures; the in-memory state remains usable.
  }
}

/**
 * Returns a browser-session identifier and keeps it stable across reloads in the same tab.
 *
 * This is a correlation hint for the future users module, not authentication. The server
 * must treat every value from the browser as untrusted.
 */
export function getBookingSessionId(): string {
  const existing = read(SESSION_KEY);
  if (existing) return existing;

  const created = newId('session-');
  write(SESSION_KEY, created);
  return created;
}

export function loadBookingCustomer(): BookingCustomer | null {
  const raw = read(CUSTOMER_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null) return null;

    const candidate = parsed as Partial<BookingCustomer>;
    if (
      typeof candidate.name !== 'string' ||
      typeof candidate.email !== 'string' ||
      typeof candidate.sessionId !== 'string'
    ) {
      return null;
    }

    const name = candidate.name.trim();
    const email = candidate.email.trim();
    const sessionId = candidate.sessionId.trim();
    if (!name || !email || !sessionId) return null;

    return { name, email, sessionId };
  } catch {
    return null;
  }
}

export function saveBookingCustomer(customer: BookingCustomer): void {
  write(CUSTOMER_KEY, JSON.stringify(customer));
}

export function clearBookingCustomer(): void {
  remove(CUSTOMER_KEY);
}
