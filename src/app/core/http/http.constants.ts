/** The interceptors act only on requests under this path (AD-12); the proxy forwards it to the Mock API. */
export const API_URL_PATTERN = /^\/api(?:[/?#]|$)/;

/** From this status up, the server failed: the retry tries again, the error toast says "server" (AC-DATA-05, AC-DATA-08). */
export const SERVER_ERROR_STATUS = 500;
