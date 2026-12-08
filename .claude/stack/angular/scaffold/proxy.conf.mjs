// Dev-server proxy: the app calls a relative `/api`, and `ng serve` forwards it to the
// Mock API on API_PORT. App code never holds a host or port, and there is no CORS.
// Wired in angular.json under projects.<app>.architect.serve.options.proxyConfig.

import { ports } from './env-ports.mjs';

export default {
  '/api': {
    target: `http://localhost:${ports.api}`,
    secure: false,
  },
};
