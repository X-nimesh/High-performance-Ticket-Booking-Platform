/**
 * Policy contracts reserved for human review.
 *
 * Nothing in AI-owned code applies these policies to booking transactions. The booking
 * engine must decide whether retries are safe, which errors are retryable, and how
 * failures are isolated. Shipping an arbitrary policy would risk duplicate bookings.
 */
export interface RetryPolicy {
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly jitter: boolean;
  readonly retryableErrorCodes: readonly string[];
}

export interface FailureIsolationPolicy {
  readonly dependency: string;
  readonly timeoutMs: number;
  readonly failureThreshold: number;
  readonly cooldownMs: number;
}

export interface RequestProtectionPolicy {
  readonly requestTimeoutMs: number;
  readonly maxConcurrentRequests: number;
  readonly rateLimitMax: number;
  readonly rateLimitWindowMs: number;
}
