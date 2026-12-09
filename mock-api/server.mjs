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

/** Another policy (not `exceptId`) already has this policy number. */
const policyNoTaken = (policyNo, exceptId) =>
  db
    .get('policies')
    .some((p) => p.policyNo === policyNo && String(p.id) !== String(exceptId))
    .value();

// GET /policies/check-unique?policyNo=&excludeId= → 200 { unique }; 400 { error } without policyNo.
server.get('/api/policies/check-unique', (req, res) => {
  const policyNo = typeof req.query.policyNo === 'string' ? req.query.policyNo.trim() : '';
  if (!policyNo) {
    res.status(400).json({ error: 'policyNo is required' });
    return;
  }
  res.json({ unique: !policyNoTaken(policyNo, req.query.excludeId) });
});

// POST /policies: 409 { error } when another policy has the policyNo; otherwise version 1.
server.post('/api/policies', (req, res, next) => {
  if (policyNoTaken(req.body.policyNo)) {
    res.status(409).json({ error: `Policy number ${req.body.policyNo} is already in use` });
    return;
  }
  req.body.version = 1;
  next();
});

// PUT /policies/:id: 409 { error } when another policy has the policyNo.
server.put('/api/policies/:id', (req, res, next) => {
  if (policyNoTaken(req.body.policyNo, req.params.id)) {
    res.status(409).json({ error: `Policy number ${req.body.policyNo} is already in use` });
    return;
  }
  next();
});

// PUT/PATCH on policies, messages and recommendations: If-Match is accepted and ignored,
// and version keeps its stored value whatever the body says (DEC-33).
server.use('/api/:resource(policies|messages|recommendations)/:id', (req, _res, next) => {
  if (req.method === 'PUT' || req.method === 'PATCH') {
    const stored = db.get(req.params.resource).getById(req.params.id).value();
    if (stored) req.body.version = stored.version;
  }
  next();
});

// POST /messages/:id/replies: messageId is the message's numeric id, as in the seed.
// json-server's own nested route would store it as a string, so this posts to /replies.
server.post('/api/messages/:id/replies', (req, _res, next) => {
  req.body.messageId = Number(req.params.id);
  req.url = '/api/replies';
  next();
});

// GET /accountOptions → { segments, lines, brokers, underwriters, stages }: the distinct values
// of the seed's accounts, sorted alphabetically, computed once at start (DEC-40). The stages are
// the six stepper steps, in order.
const STAGES = ['Submitted', 'Review', 'Quote', 'Bind', 'Issue', 'Renew'];
const distinctSorted = (field) =>
  [...new Set(seed.accounts.map((a) => a[field]))].sort((a, b) => a.localeCompare(b));
const accountOptions = {
  segments: distinctSorted('segment'),
  lines: distinctSorted('line'),
  brokers: distinctSorted('broker'),
  underwriters: distinctSorted('underwriter'),
  stages: STAGES,
};
server.get('/api/accountOptions', (_req, res) => {
  res.json(accountOptions);
});

/** Another account (not `exceptId`) already has this account number. */
const accountNumberTaken = (accountNumber, exceptId) =>
  db
    .get('accounts')
    .some((a) => a.accountNumber === accountNumber && String(a.id) !== String(exceptId))
    .value();

// GET /accounts/check-unique?accountNumber=&excludeId= → 200 { unique }; 400 { error } without
// accountNumber. Registered before the router, which would read "check-unique" as an id.
server.get('/api/accounts/check-unique', (req, res) => {
  const accountNumber =
    typeof req.query.accountNumber === 'string' ? req.query.accountNumber.trim() : '';
  if (!accountNumber) {
    res.status(400).json({ error: 'accountNumber is required' });
    return;
  }
  res.json({ unique: !accountNumberTaken(accountNumber, req.query.excludeId) });
});

// ── End of custom endpoints. ──

server.use('/api', router);

const listener = server.listen(ports.api, () => {
  process.stdout.write(`Mock API on http://localhost:${ports.api}/api\n`);
});
listener.on('error', (e) => {
  process.stderr.write(`Mock API: cannot listen on port ${ports.api}: ${e.message}\n`);
  process.exit(1);
});
