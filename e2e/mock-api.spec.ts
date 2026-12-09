// The Mock API against the Spec's Data contract (specs/spec.md § 6), through the dev
// server's `/api` proxy. These tests cover the contract and T-01's seed rules, not an AC
// of their own, so their names start with "Data contract".

import { expect, test, type APIRequestContext } from '@playwright/test';

type Row = Record<string, unknown>;

async function getJson<T>(request: APIRequestContext, url: string): Promise<T> {
  const res = await request.get(url);
  expect(res.status(), `GET ${url}`).toBe(200);
  return (await res.json()) as T;
}

/** Every row has exactly these keys. */
function expectKeys(rows: readonly Row[], keys: readonly string[]): void {
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) expect(Object.keys(row).sort()).toEqual([...keys].sort());
}

/** Every value in `values` appears at least once in `rows[field]`. */
function expectCovers(rows: readonly Row[], field: string, values: readonly unknown[]): void {
  const seen = new Set(rows.map((row) => row[field]));
  for (const value of values) expect(seen, `${field} = ${String(value)}`).toContain(value);
}

const LINES = [
  'Marine Cargo',
  'General Liability',
  'Workers Comp',
  'Property',
  'Umbrella',
  'D&O Liability',
  'Cyber Liability',
  'Medical Malpractice',
  'Environmental Liability',
  'Product Liability',
];

const MARITIME = 'Maritime Logistics Corp';

test.describe('Data contract: seed', () => {
  test('Data contract: GET /api/session is the session of DEC-08', async ({ request }) => {
    expect(await getJson<Row>(request, '/api/session')).toEqual({
      id: 1,
      name: 'Arthur',
      initials: 'AR',
    });
  });

  test('Data contract: GET /api/portfolioGoals has the four goals', async ({ request }) => {
    const goals = await getJson<Row>(request, '/api/portfolioGoals');
    expect(goals).toEqual({
      lossRatio: { actual: expect.any(Number), target: expect.any(Number) },
      renewalRetention: {
        actual: expect.any(Number),
        targetMin: expect.any(Number),
        targetMax: expect.any(Number),
      },
      newBusiness: { actual: expect.any(Number), target: expect.any(Number) },
      annualGwp: { actual: expect.any(Number), target: expect.any(Number) },
    });
  });

  test('Data contract: GET /api/accounts pages 10 rows with X-Total-Count of at least 25', async ({
    request,
  }) => {
    const res = await request.get('/api/accounts?_page=1&_limit=10');
    expect(res.status()).toBe(200);
    expect(((await res.json()) as Row[]).length).toBe(10);
    expect(Number(res.headers()['x-total-count'])).toBeGreaterThanOrEqual(25);
    expect(res.headers()['link']).toContain('rel="next"');
  });

  test('Data contract: accounts have the contract fields and every named value', async ({
    request,
  }) => {
    const accounts = await getJson<Row[]>(request, '/api/accounts');
    expect(accounts.length).toBeGreaterThanOrEqual(25);
    expectKeys(accounts, [
      'id',
      'name',
      'segment',
      'status',
      'owner',
      'line',
      'broker',
      'renewalDate',
      'premium',
      'ratedPremium',
      'lossRatio',
      'appetite',
      'triage',
      'winnability',
      'address',
      'accountNumber',
      'underwriter',
      'logoUrl',
      'stage',
      'compliance',
      'metrics',
      'version',
    ]);
    for (const account of accounts) {
      expect(Object.keys(account['address'] as Row).sort()).toEqual(['line1', 'line2']);
      expect(Object.keys(account['metrics'] as Row).sort()).toEqual([
        'lossRatioTarget',
        'premiumGrowthPct',
        'premiumTarget',
        'writtenPremium',
      ]);
      expectKeys(account['compliance'] as Row[], ['id', 'label', 'done']);
    }
    expectCovers(accounts, 'status', ['Active', 'Under review']);
    expectCovers(accounts, 'appetite', ['High', 'Medium', 'Cautious']);
    expectCovers(accounts, 'winnability', ['Very Strong', 'Strong', 'Medium', 'Weak']);
    expectCovers(accounts, 'stage', ['Submitted', 'Review', 'Quote', 'Bind', 'Issue', 'Renew']);
    expectCovers(accounts, 'line', LINES);
  });

  test('Data contract: only Maritime Logistics Corp has a logo', async ({ request }) => {
    const accounts = await getJson<Row[]>(request, '/api/accounts');
    for (const account of accounts) {
      expect(account['logoUrl'], String(account['name'])).toBe(
        account['name'] === MARITIME ? '/assets/images/maritime-logistics-logo.png' : null,
      );
    }
    const logo = await request.get('/assets/images/maritime-logistics-logo.png');
    expect(logo.status()).toBe(200);
    expect(logo.headers()['content-type']).toBe('image/png');
  });

  test('Data contract: GET /api/accounts filters by q, status and appetite', async ({
    request,
  }) => {
    const byName = await getJson<Row[]>(request, '/api/accounts?q=Maritime');
    expect(byName.map((a) => a['name'])).toEqual([MARITIME]);
    const filtered = await getJson<Row[]>(request, '/api/accounts?status=Active&appetite=High');
    expect(filtered.length).toBeGreaterThan(0);
    for (const a of filtered) expect([a['status'], a['appetite']]).toEqual(['Active', 'High']);
    const sorted = await getJson<Row[]>(request, '/api/accounts?_sort=premium&_order=desc');
    const premiums = sorted.map((a) => a['premium'] as number);
    expect(premiums).toEqual([...premiums].sort((a, b) => b - a));
  });

  test('Data contract: GET /api/accounts/:id returns 404 when absent', async ({ request }) => {
    expect((await request.get('/api/accounts/99999')).status()).toBe(404);
  });

  test('Data contract: policies have the contract fields, every line and status, and the edge cases', async ({
    request,
  }) => {
    const policies = await getJson<Row[]>(request, '/api/policies');
    expectKeys(policies, [
      'id',
      'accountId',
      'policyNo',
      'lob',
      'status',
      'effective',
      'expiration',
      'premium',
      'expiringPremium',
      'expiringTech',
      'renewalToTech',
      'renewalTech',
      'lossRatio',
      'version',
    ]);
    expectCovers(policies, 'lob', LINES);
    expectCovers(policies, 'status', ['Active', 'Pending']);
    expect(policies.some((p) => p['effective'] === null && p['expiration'] === null)).toBe(true);
    expect(policies.some((p) => p['expiringPremium'] === 0)).toBe(true);
    expect(policies.some((p) => p['lossRatio'] === null)).toBe(true);
    for (const p of policies) {
      expect(p['policyNo']).toMatch(/^[A-Z0-9-]{4,20}$/);
      expect(typeof p['version']).toBe('number');
    }
    expect(new Set(policies.map((p) => p['policyNo'])).size).toBe(policies.length);
  });

  test('Data contract: the work queue has 30 items, 12 for the session user, and every status and type', async ({
    request,
  }) => {
    const items = await getJson<Row[]>(request, '/api/workQueue');
    expect(items.length).toBeGreaterThanOrEqual(30);
    expectKeys(items, [
      'id',
      'type',
      'priority',
      'account',
      'accountId',
      'line',
      'originator',
      'status',
      'created',
      'due',
      'assigneeId',
    ]);
    expect(items.filter((i) => i['assigneeId'] === 1).length).toBeGreaterThanOrEqual(12);
    expectCovers(items, 'status', ['New', 'Pending Review', 'Completed']);
    expectCovers(items, 'type', ['Underwriter Referral', 'Loss Control Request', 'Email']);
    const mine = await getJson<Row[]>(request, '/api/workQueue?assigneeId=1');
    expect(mine.length).toBe(items.filter((i) => i['assigneeId'] === 1).length);
  });

  test('Data contract: news has every impact, and the newest three come sorted', async ({
    request,
  }) => {
    const news = await getJson<Row[]>(request, '/api/news');
    expectKeys(news, ['id', 'title', 'source', 'publishedAt', 'impact']);
    expectCovers(news, 'impact', ['high', 'medium', 'low']);
    const newest = await getJson<Row[]>(
      request,
      '/api/news?_sort=publishedAt&_order=desc&_limit=3',
    );
    expect(newest.length).toBe(3);
    const dates = newest.map((n) => String(n['publishedAt']));
    expect(dates).toEqual([...dates].sort().reverse());
  });

  test('Data contract: messages, replies and recommendations have their shapes and values', async ({
    request,
  }) => {
    const messages = await getJson<Row[]>(request, '/api/messages');
    expectKeys(messages, [
      'id',
      'accountId',
      'subject',
      'sender',
      'sentAt',
      'body',
      'status',
      'attachments',
      'version',
    ]);
    expectCovers(messages, 'status', ['new', 'responded', 'read']);
    expectKeys(
      messages.flatMap((m) => m['attachments'] as Row[]),
      ['name', 'sizeKb'],
    );

    const replies = await getJson<Row[]>(request, '/api/replies');
    expectKeys(replies, ['id', 'messageId', 'author', 'body', 'sentAt']);
    const first = replies[0];
    const nested = await getJson<Row[]>(
      request,
      `/api/messages/${String(first?.['messageId'])}/replies`,
    );
    expect(nested).toContainEqual(first);

    const recommendations = await getJson<Row[]>(request, '/api/recommendations');
    expectKeys(recommendations, ['id', 'accountId', 'title', 'detail', 'status', 'version']);
    expectCovers(recommendations, 'status', ['open', 'applied']);

    const attention = await getJson<Row[]>(request, '/api/attentionItems');
    expectKeys(attention, ['id', 'accountId', 'title', 'detail', 'linkLabel']);
  });

  test('Data contract: GET /api/winnability/:accountId and its monthly scores', async ({
    request,
  }) => {
    const accounts = await getJson<Row[]>(request, '/api/accounts');
    for (const account of accounts) {
      const w = await getJson<Row>(request, `/api/winnability/${String(account['id'])}`);
      expect(w).toEqual({
        id: account['id'],
        score: expect.any(Number),
        level: account['winnability'],
        position: {
          yourScore: w['score'],
          marketAvg: expect.any(Number),
          topCompetitor: expect.any(Number),
        },
        increasing: expect.any(Array),
        decreasing: expect.any(Array),
      });
      expectKeys(
        [...(w['increasing'] as Row[]), ...(w['decreasing'] as Row[])],
        ['factor', 'impact'],
      );
    }
    const scores = await getJson<Row[]>(request, '/api/winnabilityScores');
    expectKeys(scores, ['id', 'accountId', 'date', 'score']);
  });

  test('Data contract: Maritime Logistics Corp has sample data in every resource', async ({
    request,
  }) => {
    const [maritime] = await getJson<Row[]>(
      request,
      `/api/accounts?name=${encodeURIComponent(MARITIME)}`,
    );
    expect(maritime).toBeDefined();
    const id = String(maritime?.['id']);
    expect(maritime?.['stage']).toBe('Issue');

    const policies = await getJson<Row[]>(request, `/api/policies?accountId=${id}`);
    expect(policies.map((p) => p['policyNo'])).toEqual(
      expect.arrayContaining(['17030212', '4631092', '9182371', '5274936']),
    );
    expect((await getJson<Row[]>(request, `/api/attentionItems?accountId=${id}`)).length).toBe(3);
    expect((await getJson<Row[]>(request, `/api/recommendations?accountId=${id}`)).length).toBe(2);

    const messages = await getJson<Row[]>(
      request,
      `/api/messages?accountId=${id}&_sort=sentAt&_order=desc`,
    );
    expect(messages.length).toBeGreaterThanOrEqual(4);
    expect(messages.some((m) => (m['attachments'] as Row[]).length > 0)).toBe(true);
    const replied = await Promise.all(
      messages.map((m) => getJson<Row[]>(request, `/api/messages/${String(m['id'])}/replies`)),
    );
    expect(replied.some((r) => r.length > 0)).toBe(true);

    const winnability = await getJson<Row>(request, `/api/winnability/${id}`);
    expect([winnability['score'], winnability['level']]).toEqual([82, 'Very Strong']);

    const scores = await getJson<Row[]>(request, `/api/winnabilityScores?accountId=${id}`);
    const months = new Set(scores.map((s) => String(s['date']).slice(0, 7)));
    expect(months.size).toBeGreaterThanOrEqual(6);
  });

  test('Data contract: one account has no policies, attention items, recommendations or messages', async ({
    request,
  }) => {
    const accounts = await getJson<Row[]>(request, '/api/accounts');
    const empty = [];
    for (const account of accounts) {
      const q = `accountId=${String(account['id'])}`;
      const counts = await Promise.all(
        ['policies', 'attentionItems', 'recommendations', 'messages'].map(
          async (r) => (await getJson<Row[]>(request, `/api/${r}?${q}`)).length,
        ),
      );
      if (counts.every((n) => n === 0)) empty.push(account['name']);
    }
    expect(empty.length).toBeGreaterThanOrEqual(1);
  });
});

test.describe('Data contract: custom endpoints and write rules', () => {
  test('Data contract: GET /api/policies/check-unique answers 200 { unique } and 400 without policyNo', async ({
    request,
  }) => {
    const taken = await request.get('/api/policies/check-unique?policyNo=17030212');
    expect(taken.status()).toBe(200);
    expect(await taken.json()).toEqual({ unique: false });

    expect(await getJson<Row>(request, '/api/policies/check-unique?policyNo=NEW-0001')).toEqual({
      unique: true,
    });
    // The policy being edited doesn't count against its own number.
    expect(
      await getJson<Row>(request, '/api/policies/check-unique?policyNo=17030212&excludeId=1'),
    ).toEqual({ unique: true });
    expect(
      await getJson<Row>(request, '/api/policies/check-unique?policyNo=17030212&excludeId=2'),
    ).toEqual({ unique: false });

    for (const url of ['/api/policies/check-unique', '/api/policies/check-unique?policyNo=']) {
      const missing = await request.get(url);
      expect(missing.status(), url).toBe(400);
      expect(await missing.json()).toEqual({ error: expect.any(String) });
    }
  });

  test('Data contract: POST /api/policies answers 409 for a taken policyNo and sets version 1', async ({
    request,
  }) => {
    const body = {
      accountId: 27,
      lob: 'Cyber Liability',
      status: 'Pending',
      effective: null,
      expiration: null,
      premium: 1000,
      expiringPremium: 0,
      expiringTech: 0,
      renewalToTech: 0,
      renewalTech: 0,
      lossRatio: null,
    };
    const duplicate = await request.post('/api/policies', {
      data: { ...body, policyNo: '4631092' },
    });
    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toEqual({ error: expect.any(String) });

    const created = await request.post('/api/policies', {
      data: { ...body, policyNo: 'E2E-POST-01', version: 7 },
    });
    expect(created.status()).toBe(201);
    const policy = (await created.json()) as Row;
    expect(policy).toMatchObject({ ...body, policyNo: 'E2E-POST-01', version: 1 });
    // Leave the shared in-memory data as it was.
    expect((await request.delete(`/api/policies/${String(policy['id'])}`)).status()).toBe(200);
  });

  test('Data contract: PUT /api/policies/:id answers 409 for another policy’s number and ignores If-Match', async ({
    request,
  }) => {
    const original = await getJson<Row>(request, '/api/policies/2');
    const duplicate = await request.put('/api/policies/2', {
      data: { ...original, policyNo: '17030212' },
      headers: { 'If-Match': String(original['version']) },
    });
    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toEqual({ error: expect.any(String) });

    // If-Match is accepted and ignored (DEC-33): a stale one succeeds, and version keeps its value.
    const updated = await request.put('/api/policies/2', {
      data: { ...original, premium: 180000, version: 99 },
      headers: { 'If-Match': '99' },
    });
    expect(updated.status()).toBe(200);
    expect(await updated.json()).toEqual({ ...original, premium: 180000 });

    const restored = await request.put('/api/policies/2', { data: original });
    expect(await restored.json()).toEqual(original);
  });

  test('Data contract: PATCH on messages and recommendations ignores If-Match and keeps version', async ({
    request,
  }) => {
    for (const [url, change] of [
      ['/api/messages/1', { status: 'responded' }],
      ['/api/recommendations/1', { status: 'applied' }],
    ] as const) {
      const original = await getJson<Row>(request, url);
      const patched = await request.patch(url, {
        data: { ...change, version: 42 },
        headers: { 'If-Match': '42' },
      });
      expect(patched.status(), url).toBe(200);
      expect(await patched.json()).toEqual({ ...original, ...change });
      await request.patch(url, { data: { status: original['status'] } });
      expect(await getJson<Row>(request, url)).toEqual(original);
    }
  });

  test('Data contract: POST /api/messages/:id/replies adds a reply to that message', async ({
    request,
  }) => {
    const created = await request.post('/api/messages/2/replies', {
      data: { author: 'Arthur', body: 'Thanks, Sarah.', sentAt: '2025-04-06T09:00:00Z' },
    });
    expect(created.status()).toBe(201);
    const reply = (await created.json()) as Row;
    expect(reply).toMatchObject({ messageId: 2, author: 'Arthur', body: 'Thanks, Sarah.' });
    expect(await getJson<Row[]>(request, '/api/messages/2/replies')).toContainEqual(reply);
    expect((await request.delete(`/api/replies/${String(reply['id'])}`)).status()).toBe(200);
  });
});

// ── Account endpoints (T-35): AC-MANAGE-18 ──

const STEPPER_STAGES = ['Submitted', 'Review', 'Quote', 'Bind', 'Issue', 'Renew'];

/** Today plus `days`, as the YYYY-MM-DD the form sends (local time, like the form). */
function isoDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A body the account form could send, with `over` applied on top. */
function accountBody(over: Row = {}): Row {
  return {
    name: 'E2E Account',
    accountNumber: '90001',
    segment: 'Large Enterprise',
    line: 'Property',
    broker: 'Willis Towers',
    underwriter: 'Kate Johnson',
    status: 'Active',
    appetite: 'High',
    winnability: 'Strong',
    stage: 'Submitted',
    renewalDate: isoDate(30),
    premium: 1_000_000,
    ratedPremium: null,
    lossRatio: null,
    triage: 10,
    address: { line1: '1 Test Street', line2: 'Testville, CA 90001' },
    ...over,
  };
}

/** Creates an account through the API and returns it; the caller deletes it at the end (AD-25). */
async function createAccount(request: APIRequestContext, over: Row = {}): Promise<Row> {
  const res = await request.post('/api/accounts', { data: accountBody(over) });
  expect(res.status(), 'POST /api/accounts').toBe(201);
  return (await res.json()) as Row;
}

async function deleteAccount(request: APIRequestContext, id: unknown): Promise<void> {
  await request.delete(`/api/accounts/${String(id)}`);
}

test.describe('Data contract: account endpoints', () => {
  test('AC-MANAGE-18 every seeded account has version 1 and nothing else changed', async ({
    request,
  }) => {
    const accounts = await getJson<Row[]>(request, '/api/accounts');
    expect(accounts).toHaveLength(27);
    for (const account of accounts) expect(account['version'], String(account['id'])).toBe(1);
    expect(await getJson<Row>(request, '/api/accounts/1')).toEqual({
      id: 1,
      name: 'NAMEX Tech Solutions',
      segment: 'Large Enterprise',
      status: 'Active',
      owner: 1,
      line: 'D&O Liability',
      broker: 'Willis Towers',
      renewalDate: '2025-04-16',
      premium: 2300000,
      ratedPremium: 2800000,
      lossRatio: 32,
      appetite: 'High',
      triage: 180,
      winnability: 'Very Strong',
      address: { line1: '1200 Innovation Way', line2: 'San Jose, CA 95134' },
      accountNumber: '48211',
      underwriter: 'Kate Johnson',
      logoUrl: null,
      stage: 'Quote',
      compliance: [
        { id: 1, label: 'KYC verification', done: true },
        { id: 2, label: 'Required Documentation', done: true },
        { id: 3, label: 'Regulatory approval', done: true },
        { id: 4, label: 'Financial Verification', done: false },
      ],
      metrics: {
        lossRatioTarget: 50,
        premiumGrowthPct: 5.7,
        writtenPremium: 322000000,
        premiumTarget: 386000000,
      },
      version: 1,
    });
  });

  test('AC-MANAGE-18 GET /api/accountOptions lists the distinct sorted values of the seed and the six stages', async ({
    request,
  }) => {
    const options = await getJson<Record<string, string[]>>(request, '/api/accountOptions');
    expect(Object.keys(options).sort()).toEqual([
      'brokers',
      'lines',
      'segments',
      'stages',
      'underwriters',
    ]);
    expect(options['stages']).toEqual(STEPPER_STAGES);
    expect(options['lines']).toEqual([...LINES].sort((a, b) => a.localeCompare(b)));
    expect(options['segments']).toContain('Large Enterprise');
    expect(options['brokers']).toContain('Willis Towers');
    expect(options['underwriters']).toContain('Kate Johnson');

    // Each list is the distinct values of the seeded accounts, sorted alphabetically.
    const accounts = await getJson<Row[]>(request, '/api/accounts');
    for (const [list, field] of [
      ['segments', 'segment'],
      ['lines', 'line'],
      ['brokers', 'broker'],
      ['underwriters', 'underwriter'],
    ] as const) {
      const values = options[list] ?? [];
      expect(values, list).toEqual([...new Set(values)].sort((a, b) => a.localeCompare(b)));
      expect(new Set(values), list).toEqual(new Set(accounts.map((a) => a[field])));
    }
  });

  test('AC-MANAGE-18 accountOptions is computed at start, so a new broker does not join it', async ({
    request,
  }) => {
    const created = await createAccount(request, {
      accountNumber: '90002',
      broker: 'E2E Brand New Broker',
    });
    try {
      const options = await getJson<Record<string, string[]>>(request, '/api/accountOptions');
      expect(options['brokers']).not.toContain('E2E Brand New Broker');
    } finally {
      await deleteAccount(request, created['id']);
    }
  });

  test('AC-MANAGE-18 GET /api/accounts/check-unique answers 200 { unique } and 400 without accountNumber', async ({
    request,
  }) => {
    const taken = await request.get('/api/accounts/check-unique?accountNumber=48211');
    expect(taken.status()).toBe(200);
    expect(await taken.json()).toEqual({ unique: false });

    expect(await getJson<Row>(request, '/api/accounts/check-unique?accountNumber=90003')).toEqual({
      unique: true,
    });
    // The account being edited doesn't count against its own number.
    expect(
      await getJson<Row>(request, '/api/accounts/check-unique?accountNumber=48211&excludeId=1'),
    ).toEqual({ unique: true });
    expect(
      await getJson<Row>(request, '/api/accounts/check-unique?accountNumber=48211&excludeId=2'),
    ).toEqual({ unique: false });

    for (const url of [
      '/api/accounts/check-unique',
      '/api/accounts/check-unique?accountNumber=',
      '/api/accounts/check-unique?excludeId=1',
    ]) {
      const missing = await request.get(url);
      expect(missing.status(), url).toBe(400);
      expect(await missing.json()).toEqual({ error: expect.any(String) });
    }
  });

  test('AC-MANAGE-18 POST /api/accounts answers 201 with the server-set fields and the form’s own', async ({
    request,
  }) => {
    const before = (await getJson<Row[]>(request, '/api/accounts')).map((a) => a['id']);
    const res = await request.post('/api/accounts', {
      data: accountBody({
        accountNumber: '90010',
        name: '  E2E Padded Name  ',
        ratedPremium: 1_200_000,
        lossRatio: 12.5,
        // The server owns these, whatever the body says.
        id: 4242,
        version: 7,
        owner: 5,
        logoUrl: 'https://example.test/logo.png',
        compliance: [],
        metrics: { lossRatioTarget: 1, premiumGrowthPct: 1, writtenPremium: 1, premiumTarget: 1 },
      }),
    });
    expect(res.status()).toBe(201);
    const account = (await res.json()) as Row;
    try {
      expect(before).not.toContain(account['id']);
      expect(account['id']).not.toBe(4242);
      expect(account).toEqual({
        ...accountBody({ accountNumber: '90010', ratedPremium: 1_200_000, lossRatio: 12.5 }),
        id: account['id'],
        name: 'E2E Padded Name',
        version: 1,
        owner: 1,
        logoUrl: null,
        compliance: [
          { id: 1, label: 'KYC verification', done: false },
          { id: 2, label: 'Required Documentation', done: false },
          { id: 3, label: 'Regulatory approval', done: false },
          { id: 4, label: 'Financial Verification', done: false },
        ],
        metrics: { lossRatioTarget: 0, premiumGrowthPct: 0, writtenPremium: 0, premiumTarget: 0 },
      });
      expect(await getJson<Row>(request, `/api/accounts/${String(account['id'])}`)).toEqual(
        account,
      );
    } finally {
      await deleteAccount(request, account['id']);
    }
  });

  test('AC-MANAGE-18 POST /api/accounts creates the winnability record with the score of the level and the market position', async ({
    request,
  }) => {
    const others = await getJson<Row[]>(request, '/api/winnability');
    const scores = others.map((w) => w['score'] as number);
    const marketAvg = Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length);
    const topCompetitor = Math.max(...scores);

    const expected = { 'Very Strong': 82, Strong: 70, Medium: 54, Weak: 36 };
    let number = 90020;
    for (const [level, score] of Object.entries(expected)) {
      const account = await createAccount(request, {
        accountNumber: String(number++),
        winnability: level,
      });
      try {
        expect(account['winnability']).toBe(level);
        expect(await getJson<Row>(request, `/api/winnability/${String(account['id'])}`)).toEqual({
          id: account['id'],
          level,
          score,
          position: { yourScore: score, marketAvg, topCompetitor },
          increasing: [],
          decreasing: [],
        });
      } finally {
        await deleteAccount(request, account['id']);
      }
    }
  });

  test('AC-MANAGE-18 POST /api/accounts answers 409 for a taken account number and stores nothing', async ({
    request,
  }) => {
    const before = await getJson<Row[]>(request, '/api/accounts');
    const duplicate = await request.post('/api/accounts', {
      data: accountBody({ accountNumber: '48211' }),
    });
    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toEqual({ error: expect.any(String) });
    expect(await getJson<Row[]>(request, '/api/accounts')).toEqual(before);
  });

  test('AC-MANAGE-18 POST /api/accounts answers 400 with fields for each rule of AC-MANAGE-05', async ({
    request,
  }) => {
    const long = (n: number): string => 'x'.repeat(n);
    const cases: readonly (readonly [string, Row])[] = [
      ['name', { name: '' }],
      ['name', { name: ' a ' }],
      ['name', { name: long(101) }],
      ['name', { name: 42 }],
      ['accountNumber', { accountNumber: '1234' }],
      ['accountNumber', { accountNumber: '123456' }],
      ['accountNumber', { accountNumber: 'abcde' }],
      ['accountNumber', { accountNumber: 12345 }],
      ['segment', { segment: '' }],
      ['line', { line: ' ' }],
      ['broker', { broker: null }],
      ['underwriter', { underwriter: '' }],
      ['stage', { stage: '' }],
      ['status', { status: 'Closed' }],
      ['appetite', { appetite: 'Low' }],
      ['winnability', { winnability: 'Great' }],
      ['renewalDate', { renewalDate: '' }],
      ['renewalDate', { renewalDate: 'next week' }],
      ['renewalDate', { renewalDate: '2027-02-30' }],
      ['renewalDate', { renewalDate: isoDate(-1) }],
      ['premium', { premium: -1 }],
      ['premium', { premium: 1.5 }],
      ['premium', { premium: 10_000_000_001 }],
      ['premium', { premium: '1000' }],
      ['premium', { premium: null }],
      ['ratedPremium', { ratedPremium: -1 }],
      ['ratedPremium', { ratedPremium: 2.5 }],
      ['ratedPremium', { ratedPremium: 10_000_000_001 }],
      ['lossRatio', { lossRatio: -0.1 }],
      ['lossRatio', { lossRatio: 100.1 }],
      ['lossRatio', { lossRatio: 12.55 }],
      ['triage', { triage: -1 }],
      ['triage', { triage: 1000 }],
      ['triage', { triage: 1.5 }],
      ['triage', { triage: null }],
      ['address.line1', { address: { line1: '', line2: 'Somewhere' } }],
      ['address.line1', { address: { line1: long(101), line2: 'Somewhere' } }],
      ['address.line2', { address: { line1: 'Somewhere', line2: '' } }],
      ['address.line2', { address: { line1: 'Somewhere', line2: long(101) } }],
    ];
    const before = await getJson<Row[]>(request, '/api/accounts');
    for (const [field, change] of cases) {
      const res = await request.post('/api/accounts', { data: accountBody(change) });
      const label = `${field} ${JSON.stringify(change).slice(0, 60)}`;
      expect(res.status(), label).toBe(400);
      const body = (await res.json()) as { error: string; fields: Record<string, string> };
      expect(typeof body.error, label).toBe('string');
      expect(Object.keys(body.fields), label).toEqual([field]);
      expect(typeof body.fields[field], label).toBe('string');
    }
    expect(await getJson<Row[]>(request, '/api/accounts')).toEqual(before);
  });

  test('AC-MANAGE-18 POST /api/accounts reports every missing field and accepts the limits', async ({
    request,
  }) => {
    const empty = await request.post('/api/accounts', { data: {} });
    expect(empty.status()).toBe(400);
    const { fields } = (await empty.json()) as { fields: Record<string, string> };
    expect(Object.keys(fields).sort()).toEqual(
      [
        'name',
        'accountNumber',
        'segment',
        'line',
        'broker',
        'underwriter',
        'status',
        'appetite',
        'winnability',
        'stage',
        'renewalDate',
        'premium',
        'triage',
        'address.line1',
        'address.line2',
      ].sort(),
    );

    // The edges are valid: today's date, 2 and 100 characters, 0 and the maxima, one decimal.
    const edges: readonly Row[] = [
      { accountNumber: '90030', renewalDate: isoDate(0), name: 'Ab', premium: 0, triage: 0 },
      {
        accountNumber: '90031',
        name: 'x'.repeat(100),
        premium: 10_000_000_000,
        ratedPremium: 10_000_000_000,
        lossRatio: 100,
        triage: 999,
        address: { line1: 'x'.repeat(100), line2: 'x'.repeat(100) },
      },
      { accountNumber: '90032', ratedPremium: 0, lossRatio: 0 },
      { accountNumber: '90033', lossRatio: 33.3 },
    ];
    for (const change of edges) {
      const account = await createAccount(request, change);
      await deleteAccount(request, account['id']);
    }
  });

  test('AC-MANAGE-18 PUT /api/accounts/:id replaces only the form’s fields and ignores If-Match', async ({
    request,
  }) => {
    const created = await createAccount(request, {
      accountNumber: '90040',
      ratedPremium: 500_000,
      lossRatio: 20,
    });
    const url = `/api/accounts/${String(created['id'])}`;
    try {
      const res = await request.put(url, {
        data: accountBody({
          accountNumber: '90041',
          name: ' E2E Renamed ',
          stage: 'Bind',
          status: 'Under review',
          renewalDate: isoDate(-10), // an edit may keep or set a past date
          ratedPremium: null,
          lossRatio: null,
          address: { line1: '2 Test Street', line2: 'Elsewhere, NY 10001' },
          // The server keeps these.
          id: 999,
          owner: 5,
          version: 42,
          logoUrl: 'https://example.test/logo.png',
          compliance: [],
          metrics: { lossRatioTarget: 9, premiumGrowthPct: 9, writtenPremium: 9, premiumTarget: 9 },
        }),
        headers: { 'If-Match': '99' },
      });
      expect(res.status()).toBe(200);
      const updated = (await res.json()) as Row;
      expect(updated).toEqual({
        ...accountBody({
          accountNumber: '90041',
          stage: 'Bind',
          status: 'Under review',
          renewalDate: isoDate(-10),
          address: { line1: '2 Test Street', line2: 'Elsewhere, NY 10001' },
        }),
        id: created['id'],
        name: 'E2E Renamed',
        owner: created['owner'],
        logoUrl: null,
        compliance: created['compliance'],
        metrics: created['metrics'],
        version: 1,
      });
      expect(await getJson<Row>(request, url)).toEqual(updated);
    } finally {
      await deleteAccount(request, created['id']);
    }
  });

  test('AC-MANAGE-18 PUT /api/accounts/:id answers 404 when absent, 400 with fields, and 409 for another account’s number', async ({
    request,
  }) => {
    const missing = await request.put('/api/accounts/987654', { data: accountBody() });
    expect(missing.status()).toBe(404);

    const created = await createAccount(request, { accountNumber: '90042' });
    const url = `/api/accounts/${String(created['id'])}`;
    try {
      const invalid = await request.put(url, {
        data: accountBody({ accountNumber: '90042', name: '', premium: -5 }),
      });
      expect(invalid.status()).toBe(400);
      const body = (await invalid.json()) as { error: string; fields: Record<string, string> };
      expect(typeof body.error).toBe('string');
      expect(Object.keys(body.fields).sort()).toEqual(['name', 'premium']);

      const duplicate = await request.put(url, { data: accountBody({ accountNumber: '48211' }) });
      expect(duplicate.status()).toBe(409);
      expect(await duplicate.json()).toEqual({ error: expect.any(String) });

      // Its own number is not a conflict.
      const own = await request.put(url, { data: accountBody({ accountNumber: '90042' }) });
      expect(own.status()).toBe(200);
      expect(await getJson<Row>(request, url)).toMatchObject({ accountNumber: '90042' });
    } finally {
      await deleteAccount(request, created['id']);
    }
  });

  test('AC-MANAGE-18 PUT /api/accounts/:id that changes winnability updates the record and keeps its factors', async ({
    request,
  }) => {
    const created = await createAccount(request, { accountNumber: '90043', winnability: 'Strong' });
    const id = String(created['id']);
    try {
      // Give the new record some factors and a monthly score, as a seeded one has.
      const factors = {
        increasing: [{ factor: 'Loss history', impact: 15 }],
        decreasing: [{ factor: 'Premium pricing', impact: -19 }],
      };
      expect((await request.patch(`/api/winnability/${id}`, { data: factors })).status()).toBe(200);
      const monthly = await request.post('/api/winnabilityScores', {
        data: { accountId: created['id'], date: '2026-06-05', score: 68 },
      });
      expect(monthly.status()).toBe(201);
      const before = await getJson<Row>(request, `/api/winnability/${id}`);
      const scoresBefore = await getJson<Row[]>(request, `/api/winnabilityScores?accountId=${id}`);

      // The same level leaves the record alone.
      const same = await request.put(`/api/accounts/${id}`, {
        data: accountBody({ accountNumber: '90043', winnability: 'Strong' }),
      });
      expect(same.status()).toBe(200);
      expect(await getJson<Row>(request, `/api/winnability/${id}`)).toEqual(before);

      const changed = await request.put(`/api/accounts/${id}`, {
        data: accountBody({ accountNumber: '90043', winnability: 'Weak' }),
      });
      expect(changed.status()).toBe(200);
      expect(await getJson<Row>(request, `/api/winnability/${id}`)).toEqual({
        ...before,
        level: 'Weak',
        score: 36,
        position: { ...(before['position'] as Row), yourScore: 36 },
      });
      expect(await getJson<Row[]>(request, `/api/winnabilityScores?accountId=${id}`)).toEqual(
        scoresBefore,
      );
    } finally {
      await deleteAccount(request, created['id']);
    }
  });

  test('AC-MANAGE-18 DELETE /api/accounts/:id answers 404 when absent', async ({ request }) => {
    const res = await request.delete('/api/accounts/987654');
    expect(res.status()).toBe(404);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  test('AC-MANAGE-18 DELETE /api/accounts/:id removes the account and everything that belongs to it', async ({
    request,
  }) => {
    const count = async (url: string): Promise<number> =>
      (await getJson<Row[]>(request, url)).length;
    const totals = async (): Promise<number[]> => [
      await count('/api/policies'),
      await count('/api/messages'),
      await count('/api/replies'),
      await count('/api/attentionItems'),
      await count('/api/recommendations'),
      await count('/api/winnability'),
      await count('/api/winnabilityScores'),
      await count('/api/workQueue'),
    ];
    const post = async (url: string, data: Row): Promise<Row> => {
      const res = await request.post(url, { data });
      expect(res.status(), `POST ${url}`).toBe(201);
      return (await res.json()) as Row;
    };

    const baseline = await totals();
    const mine = await createAccount(request, { accountNumber: '90050' });
    const other = await createAccount(request, { accountNumber: '90051' });
    const owned = async (accountId: unknown): Promise<void> => {
      await post('/api/policies', {
        accountId,
        policyNo: `E2E-DEL-${String(accountId)}`,
        lob: 'Property',
        status: 'Active',
        effective: '2026-01-01',
        expiration: '2027-01-01',
        premium: 1000,
        expiringPremium: 0,
        expiringTech: 0,
        renewalToTech: 0,
        renewalTech: 0,
        lossRatio: null,
        version: 1,
      });
      const message = await post('/api/messages', {
        accountId,
        subject: 'E2E',
        sender: 'Someone',
        sentAt: '2026-06-01T09:00:00Z',
        body: 'Hello',
        status: 'new',
        attachments: [],
        version: 1,
      });
      await post(`/api/messages/${String(message['id'])}/replies`, {
        author: 'Arthur',
        body: 'Hi',
        sentAt: '2026-06-02T09:00:00Z',
      });
      await post('/api/attentionItems', { accountId, title: 'E2E', detail: 'x', linkLabel: 'y' });
      await post('/api/recommendations', {
        accountId,
        title: 'E2E',
        detail: 'x',
        status: 'open',
        version: 1,
      });
      await post('/api/winnabilityScores', { accountId, date: '2026-06-05', score: 60 });
      await post('/api/workQueue', {
        type: 'Underwriter Referral',
        priority: 'High',
        account: 'E2E Account',
        accountId,
        line: 'Property',
        originator: 'Sam Masters',
        status: 'New',
        created: '2026-06-01',
        due: '2026-06-08',
        assigneeId: 1,
      });
    };
    await owned(mine['id']);
    await owned(other['id']);
    try {
      // Each new account has one row of every kind, its winnability record included.
      expect(await totals()).toEqual(baseline.map((n) => n + 2));

      const res = await request.delete(`/api/accounts/${String(mine['id'])}`, {
        headers: { 'If-Match': '99' },
      });
      expect(res.status()).toBe(200);

      expect((await request.get(`/api/accounts/${String(mine['id'])}`)).status()).toBe(404);
      expect(
        (await request.get(`/api/winnability/${String(mine['id'])}`)).status(),
        'winnability',
      ).toBe(404);
      for (const [url, key] of [
        ['policies', 'accountId'],
        ['messages', 'accountId'],
        ['attentionItems', 'accountId'],
        ['recommendations', 'accountId'],
        ['winnabilityScores', 'accountId'],
        ['workQueue', 'accountId'],
      ] as const) {
        expect(await count(`/api/${url}?${key}=${String(mine['id'])}`), url).toBe(0);
        expect(await count(`/api/${url}?${key}=${String(other['id'])}`), url).toBe(1);
      }
      // Its message's reply went with it; the other account's reply stays.
      expect(await count('/api/replies')).toBe((baseline[2] ?? 0) + 1);
      // Everything else is untouched.
      expect(await getJson<Row>(request, `/api/accounts/${String(other['id'])}`)).toEqual(other);
    } finally {
      await deleteAccount(request, mine['id']);
      await deleteAccount(request, other['id']);
    }
    expect(await totals()).toEqual(baseline);
  });

  test('AC-MANAGE-18 PATCH and DELETE on /api/accounts/:id accept If-Match and keep version', async ({
    request,
  }) => {
    const created = await createAccount(request, { accountNumber: '90052' });
    const url = `/api/accounts/${String(created['id'])}`;
    try {
      const patched = await request.patch(url, {
        data: { stage: 'Review', version: 42 },
        headers: { 'If-Match': '42' },
      });
      expect(patched.status()).toBe(200);
      expect(await patched.json()).toEqual({ ...created, stage: 'Review' });
    } finally {
      expect((await request.delete(url, { headers: { 'If-Match': '42' } })).status()).toBe(200);
    }
  });
});
