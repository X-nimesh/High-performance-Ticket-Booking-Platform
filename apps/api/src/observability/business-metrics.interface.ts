/**
 * Business metric contract.
 *
 * These counters describe domain outcomes and must only be recorded at transaction
 * boundaries owned by the human booking implementation. AI-owned infrastructure code
 * must not increment them, because doing so would fabricate business evidence.
 *
 * Labels are intentionally low-cardinality enums. Never add user IDs, booking IDs, raw
 * URLs, idempotency keys, or free-form error messages as labels.
 */
export type BookingFailureReason =
  | 'validation'
  | 'inventory_conflict'
  | 'payment_failure'
  | 'idempotency_conflict'
  | 'internal'
  | 'unknown';

export interface BusinessMetrics {
  recordBookingSuccess(): void;
  recordBookingFailure(reason: BookingFailureReason): void;
  recordInventoryConflict(): void;
  recordPaymentFailure(): void;
  recordIdempotencyHit(): void;
  recordTransactionRetry(): void;
  recordInventoryConsistencyViolation(): void;
}

export const BUSINESS_METRICS = Symbol('BUSINESS_METRICS');
