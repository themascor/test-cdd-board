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
// Feature Tickets never edit this file or seed.json. A gap is a Spec change (T-35 was one:
// the account endpoints, AC-MANAGE-18).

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

// PATCH on accounts, and PUT/PATCH on policies, messages and recommendations: If-Match is accepted and ignored,
// and version keeps its stored value whatever the body says (DEC-33).
server.use('/api/:resource(accounts|policies|messages|recommendations)/:id', (req, _res, next) => {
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

// The form's fields, which POST and PUT take from the body (DEC-41). Everything else on an
// account (id, owner, logoUrl, compliance, metrics, version) belongs to the server.
const MAX_MONEY = 10_000_000_000;
const isText = (v) => typeof v === 'string';
const isWhole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isOneDecimal = (v) =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v * 10 - Math.round(v * 10)) < 1e-9;

/** Today as YYYY-MM-DD, in the server's local time (the form's "today"). */
const todayIso = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const isRealDate = (v) => {
  if (!isText(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

/**
 * The rules of AC-MANAGE-05, as { <field>: message }. An empty object means valid. The address
 * lines are keyed `address.line1` and `address.line2`. `isNew` adds "renewal date not before today".
 */
function validateAccount(body, isNew) {
  const fields = {};
  const name = isText(body.name) ? body.name.trim() : '';
  if (name.length < 2 || name.length > 100)
    fields.name = 'Account name must be 2 to 100 characters';
  if (!isText(body.accountNumber) || !/^\d{5}$/.test(body.accountNumber))
    fields.accountNumber = 'Account number must be 5 digits';
  for (const f of ['segment', 'line', 'broker', 'underwriter', 'stage']) {
    if (!isText(body[f]) || !body[f].trim()) fields[f] = `${f} is required`;
  }
  const oneOf = {
    status: ['Active', 'Under review'],
    appetite: ['High', 'Medium', 'Cautious'],
    winnability: ['Very Strong', 'Strong', 'Medium', 'Weak'],
  };
  for (const [f, allowed] of Object.entries(oneOf)) {
    if (!allowed.includes(body[f])) fields[f] = `${f} must be one of: ${allowed.join(', ')}`;
  }
  if (!isRealDate(body.renewalDate)) fields.renewalDate = 'Renewal date must be a valid date';
  else if (isNew && body.renewalDate < todayIso())
    fields.renewalDate = 'Renewal date must not be before today';
  if (!isWhole(body.premium, 0, MAX_MONEY))
    fields.premium = 'Premium must be whole dollars, 0 to 10,000,000,000';
  if (body.ratedPremium != null && !isWhole(body.ratedPremium, 0, MAX_MONEY))
    fields.ratedPremium = 'Rated premium must be whole dollars, 0 to 10,000,000,000';
  if (
    body.lossRatio != null &&
    !(isOneDecimal(body.lossRatio) && body.lossRatio >= 0 && body.lossRatio <= 100)
  )
    fields.lossRatio = 'Loss ratio must be 0 to 100 with at most one decimal';
  if (!isWhole(body.triage, 0, 999)) fields.triage = 'Triage must be a whole number, 0 to 999';
  const address = body.address && typeof body.address === 'object' ? body.address : {};
  for (const f of ['line1', 'line2']) {
    const v = address[f];
    if (!isText(v) || !v.trim() || v.length > 100)
      fields[`address.${f}`] = 'Address lines are required, up to 100 characters';
  }
  return fields;
}

/** The form's fields of a valid body, in the account's own shape. */
const accountFields = (b) => ({
  name: b.name.trim(),
  segment: b.segment,
  status: b.status,
  line: b.line,
  broker: b.broker,
  renewalDate: b.renewalDate,
  premium: b.premium,
  ratedPremium: b.ratedPremium ?? null,
  lossRatio: b.lossRatio ?? null,
  appetite: b.appetite,
  triage: b.triage,
  winnability: b.winnability,
  address: { line1: b.address.line1, line2: b.address.line2 },
  accountNumber: b.accountNumber,
  underwriter: b.underwriter,
  stage: b.stage,
});

// The score of a new or changed winnability level (DEC-51).
const WINNABILITY_SCORES = { 'Very Strong': 82, Strong: 70, Medium: 54, Weak: 36 };

/** The body, or the 400 it earns: sends the response and returns null when invalid. */
function validBody(req, res, isNew) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const fields = validateAccount(body, isNew);
  if (Object.keys(fields).length > 0) {
    res.status(400).json({ error: 'Some fields are invalid', fields });
    return null;
  }
  return body;
}

// POST /accounts: 400 { error, fields } on a broken rule; 409 { error } when another account has
// the accountNumber; otherwise 201 with the account. The server sets id, version 1, owner (the
// session), logoUrl null, compliance (none done) and metrics (all 0), and creates the account's
// winnability record (DEC-51).
server.post('/api/accounts', (req, res) => {
  const body = validBody(req, res, true);
  if (!body) return;
  if (accountNumberTaken(body.accountNumber)) {
    res.status(409).json({ error: `Account number ${body.accountNumber} is already in use` });
    return;
  }
  const id = Math.max(0, ...db.get('accounts').map('id').value()) + 1;
  const account = {
    id,
    ...accountFields(body),
    owner: db.get('session').value().id,
    logoUrl: null,
    compliance: [
      'KYC verification',
      'Required Documentation',
      'Regulatory approval',
      'Financial Verification',
    ].map((label, i) => ({ id: i + 1, label, done: false })),
    metrics: { lossRatioTarget: 0, premiumGrowthPct: 0, writtenPremium: 0, premiumTarget: 0 },
    version: 1,
  };
  const score = WINNABILITY_SCORES[account.winnability];
  const others = db.get('winnability').map('score').value();
  const marketAvg = others.length
    ? Math.round(others.reduce((sum, n) => sum + n, 0) / others.length)
    : score;
  const topCompetitor = others.length ? Math.max(...others) : score;
  db.get('accounts').push(account).write();
  db.get('winnability')
    .push({
      id,
      score,
      level: account.winnability,
      position: { yourScore: score, marketAvg, topCompetitor },
      increasing: [],
      decreasing: [],
    })
    .write();
  res.status(201).json(account);
});

// PUT /accounts/:id: 404 when absent; 400 { error, fields } and 409 { error } as POST; otherwise
// 200 with the account. It replaces only the form's fields (DEC-41), keeping id, owner, logoUrl,
// compliance, metrics and version (If-Match is ignored, DEC-33). A changed winnability level
// updates the account's winnability record: level, score and position.yourScore (DEC-51).
server.put('/api/accounts/:id', (req, res) => {
  const stored = db
    .get('accounts')
    .find((a) => String(a.id) === req.params.id)
    .value();
  if (!stored) {
    res.status(404).json({ error: `Account ${req.params.id} not found` });
    return;
  }
  const body = validBody(req, res, false);
  if (!body) return;
  if (accountNumberTaken(body.accountNumber, stored.id)) {
    res.status(409).json({ error: `Account number ${body.accountNumber} is already in use` });
    return;
  }
  const levelChanged = body.winnability !== stored.winnability;
  const updated = Object.assign(stored, accountFields(body));
  if (levelChanged) {
    const record = db
      .get('winnability')
      .find((w) => String(w.id) === String(stored.id))
      .value();
    if (record) {
      const score = WINNABILITY_SCORES[updated.winnability];
      Object.assign(record, {
        level: updated.winnability,
        score,
        position: { ...record.position, yourScore: score },
      });
    }
  }
  db.write();
  res.json(updated);
});

// DELETE /accounts/:id: 404 { error } when absent; otherwise 200 {}, also deleting the account's
// policies, messages and their replies, attentionItems, recommendations, winnability record,
// winnabilityScores and workQueue items. If-Match is ignored.
server.delete('/api/accounts/:id', (req, res) => {
  const stored = db
    .get('accounts')
    .find((a) => String(a.id) === req.params.id)
    .value();
  if (!stored) {
    res.status(404).json({ error: `Account ${req.params.id} not found` });
    return;
  }
  const id = String(stored.id);
  const messageIds = new Set(
    db
      .get('messages')
      .filter((m) => String(m.accountId) === id)
      .map('id')
      .value()
      .map(String),
  );
  db.get('replies')
    .remove((r) => messageIds.has(String(r.messageId)))
    .write();
  const byAccount = [
    'policies',
    'messages',
    'attentionItems',
    'recommendations',
    'winnabilityScores',
    'workQueue',
  ];
  for (const name of byAccount) {
    db.get(name)
      .remove((row) => String(row.accountId) === id)
      .write();
  }
  db.get('winnability')
    .remove((w) => String(w.id) === id)
    .write();
  db.get('accounts')
    .remove((a) => String(a.id) === id)
    .write();
  res.json({});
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
