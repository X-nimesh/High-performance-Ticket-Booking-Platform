export const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(
  /\/$/,
  '',
);

export type ApiResult = {
  ok: boolean;
  status: number | null;
  statusText: string;
  durationMs: number;
  body: unknown;
  requestId: string | null;
};

export type BookingCustomer = {
  name: string;
  email: string;
  sessionId: string;
};

export type UserSession = BookingCustomer & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type BookingPayload = {
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  idempotencyKey: string;
  customer: BookingCustomer;
};

export type BookingAttempt = {
  id: string;
  at: string;
  requestId: string;
  payload: BookingPayload;
  result: ApiResult;
};

export function apiPath(path: string): string {
  return `${API_BASE}${path}`;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function formatBody(body: unknown): string {
  if (typeof body === 'string') {
    return body.length > 0 ? body : '(empty response body)';
  }
  const serialised = JSON.stringify(body, null, 2);
  return serialised ?? String(body);
}

export function messageFromBody(body: unknown): string | null {
  if (!isRecord(body)) return null;
  const message = body.message;
  if (Array.isArray(message)) {
    return message.filter((item): item is string => typeof item === 'string').join('; ');
  }
  return typeof message === 'string' ? message : null;
}

/**
 * Browser-side request helper.
 *
 * The UI deliberately reports the real HTTP outcome. It does not convert a failure into
 * a fake success, and the booking transaction remains human-owned.
 */
export async function requestJson(
  path: string,
  init: RequestInit = {},
  timeoutMs = 10_000,
): Promise<ApiResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = performance.now();

  try {
    const response = await fetch(apiPath(path), {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init.headers ?? {}),
      },
    });

    const text = await response.text();
    const contentType = response.headers.get('content-type') ?? '';
    let body: unknown = text;

    if (contentType.includes('application/json') && text.length > 0) {
      try {
        body = JSON.parse(text) as unknown;
      } catch {
        body = text;
      }
    }

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText || 'HTTP response',
      durationMs: Math.round(performance.now() - startedAt),
      body,
      requestId: response.headers.get('x-request-id'),
    };
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === 'AbortError';
    return {
      ok: false,
      status: null,
      statusText: aborted ? 'Request timed out' : 'Network error',
      durationMs: Math.round(performance.now() - startedAt),
      body: {
        error: aborted
          ? 'The request exceeded the browser timeout.'
          : error instanceof Error
            ? error.message
            : 'Unknown network error.',
      },
      requestId: null,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function checkReadiness(): Promise<ApiResult> {
  return requestJson('/api/health/ready', {}, 5_000);
}

/**
 * Persist the browser-session customer on the server. The endpoint upserts by sessionId;
 * it is not an authentication or login endpoint.
 */
export function upsertUserSession(customer: BookingCustomer): Promise<ApiResult> {
  return requestJson(
    '/api/users/session',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(customer),
    },
    10_000,
  );
}

export function newId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}${uuid}`;
}
