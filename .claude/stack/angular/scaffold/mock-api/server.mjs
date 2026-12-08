// The Mock API: serves the Spec's Data Contract over real HTTP, on its own port.
//
// - json-server, pinned to exactly 0.17.4, through its module API. Query syntax is v0's:
//   _page/_limit (with Link and X-Total-Count headers), _sort/_order, _like,
//   _gte/_lte/_ne and q.
// - The router gets an in-memory deep clone of seed.json, so the committed seed is never
//   written and every start resets.
// - Everything is under /api. Port from API_PORT (default 3001), through env-ports.mjs.
// - API_DELAY_MS (optional) slows every response, for a person trying it by hand. Tests
//   never use it: loading, error, empty and rollback states come from HttpTestingController
//   and Playwright's page.route. There are no fault switches.
//
// Feature Tickets never edit this file or seed.json. A gap is a Spec change.

import { readFileSync } from 'node:fs';
import jsonServer from 'json-server';
import { ports } from '../env-ports.mjs';

const seed = JSON.parse(readFileSync(new URL('./seed.json', import.meta.url), 'utf8'));
const delayMs = Number(process.env.API_DELAY_MS || 0);

const server = jsonServer.create();
const router = jsonServer.router(structuredClone(seed));
const db = router.db; // lowdb: db.get('accounts').find({ id }).value()

server.use(jsonServer.bodyParser);
if (delayMs > 0) server.use((_req, _res, next) => setTimeout(next, delayMs));

// ── Custom endpoints: registered before the router. T-01 fills this block in from the ──
// ── Spec's Data Contract (every non-CRUD endpoint, with its response shape and codes). ──
// Example:
// server.get('/api/policies/check-unique', (req, res) => {
//   const policyNo = String(req.query.policyNo ?? '');
//   res.json({ unique: !db.get('policies').some({ policyNo }).value() });
// });
// ── End of custom endpoints. ──

server.use('/api', router);

const listener = server.listen(ports.api, () => {
  process.stdout.write(`Mock API on http://localhost:${ports.api}/api\n`);
});
listener.on('error', (e) => {
  process.stderr.write(`Mock API: cannot listen on port ${ports.api}: ${e.message}\n`);
  process.exit(1);
});
