/** How many times a failed request is sent again, after the first try (AC-DATA-08). */
export const MAX_RETRIES = 3;

/** The statuses worth another try besides 5xx: 0 is "no answer", 408 a timeout, 429 a rate limit (AC-DATA-08). */
export const RETRYABLE_STATUSES: readonly number[] = [0, 408, 429];

/**
 * The retry delays in the app: `min(max, base × 2^attempt) × Math.random()` (AC-DATA-08). The
 * Spec gives the formula but no values; these were chosen in T-10.
 */
export const RETRY_DELAY_DEFAULTS = { baseDelayMs: 300, maxDelayMs: 4000 } as const;
