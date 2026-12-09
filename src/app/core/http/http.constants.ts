/** The interceptors act only on requests under this path (AD-12); the proxy forwards it to the Mock API. */
export const API_URL_PATTERN = /^\/api(?:[/?#]|$)/;

/** The header that carries one logical request's ID, the same on every retry (AC-DATA-06). */
export const CORRELATION_ID_HEADER = 'X-Correlation-ID';

/** The header that carries the resource's current version on a write (AC-DATA-07). */
export const IF_MATCH_HEADER = 'If-Match';

/** The methods that send `If-Match` (AC-DATA-07). */
export const IF_MATCH_METHODS: readonly string[] = ['PUT', 'PATCH', 'DELETE'];

/** The prefix of the mock token; the role follows it (AC-DATA-04, DEC-09). */
export const MOCK_TOKEN_PREFIX = 'mock-token-';

/** How many times a failed request is sent again, after the first try (AC-DATA-08). */
export const MAX_RETRIES = 3;

/** The statuses worth another try: 0 is "no answer", 408 a timeout, 429 a rate limit (AC-DATA-08). */
export const RETRYABLE_STATUSES: readonly number[] = [0, 408, 429];

/** From this status up, the server failed and another try may work (AC-DATA-08). */
export const SERVER_ERROR_STATUS = 500;

/**
 * The retry delays in the app: `min(max, base × 2^attempt) × Math.random()` (AC-DATA-08). The
 * Spec gives the formula but no values; these were chosen in T-10.
 */
export const RETRY_DELAY_DEFAULTS = { baseDelayMs: 300, maxDelayMs: 4000 } as const;

/** The translation keys of the error toasts, with the English text in `en.json` (AC-DATA-05). */
export const ERROR_TOAST_KEYS = {
  network: 'errors.network',
  notFound: 'errors.notFound',
  conflict: 'errors.conflict',
  server: 'errors.server',
  other: 'errors.other',
} as const;
