// Hosting server (AD-01), tested through its public interface: the process, PORT and HTTP.
// Run with `node --test hosting/server.test.mjs`. It serves a small fixture build, not dist/, so it needs
// no `npm run build`; the Mock API is the real one, started by the server as a child.
// The tests carry no AC: T-05 implements none.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const serverFile = fileURLToPath(new URL('./server.mjs', import.meta.url));

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

describe('Hosting: one origin for the app and the Mock API', () => {
  let dir;
  let child;
  let base;
  let log = '';

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'hosting-test-'));
    mkdirSync(join(dir, 'dist'));
    writeFileSync(join(dir, 'dist', 'index.html'), '<!doctype html><title>fixture app</title>');
    writeFileSync(join(dir, 'dist', 'main-ABC123.js'), 'console.log("fixture");');
    writeFileSync(join(dir, 'dist', 'manifest.webmanifest'), '{"name":"fixture"}');
    writeFileSync(join(dir, 'dist', 'ngsw-worker.js'), 'console.log("worker");');

    const port = await freePort();
    const apiPort = await freePort();
    base = `http://127.0.0.1:${port}`;
    // cwd is the empty temp folder, so env-ports.mjs finds no .env.ports to override these.
    child = spawn(process.execPath, [serverFile], {
      cwd: dir,
      env: {
        ...process.env,
        PORT: String(port),
        API_PORT: String(apiPort),
        HOSTING_DIST: join(dir, 'dist'),
      },
    });
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));

    // The Mock API starts after the server listens: wait until /api answers.
    for (let i = 0; i < 100; i++) {
      const up = await fetch(`${base}/api/accounts`).then(
        (r) => r.ok,
        () => false,
      );
      if (up) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`hosting server did not come up. Log:\n${log}`);
  });

  after(() => {
    child.kill('SIGTERM');
    rmSync(dir, { recursive: true, force: true });
  });

  it('serves the app at /', async () => {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/);
    assert.match(await res.text(), /fixture app/);
  });

  it('returns the app for a deep link such as /accounts/1', async () => {
    const res = await fetch(`${base}/accounts/1`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/);
    assert.match(await res.text(), /fixture app/);
  });

  it('serves a built file as itself, with its own content type', async () => {
    const res = await fetch(`${base}/main-ABC123.js`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /javascript/);
    assert.match(await res.text(), /fixture/);
  });

  it('AC-PWA-06 serves the web app manifest as application/manifest+json', async () => {
    const res = await fetch(`${base}/manifest.webmanifest`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /^application\/manifest\+json/);
    assert.deepEqual(await res.json(), { name: 'fixture' });
  });

  it('AC-PWA-06 serves ngsw-worker.js, which has no hash in its name, with no-cache', async () => {
    const res = await fetch(`${base}/ngsw-worker.js`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /javascript/);
    assert.equal(res.headers.get('cache-control'), 'no-cache');
  });

  it('answers 404 for a missing file, never the app', async () => {
    const res = await fetch(`${base}/missing.js`);
    assert.equal(res.status, 404);
  });

  it('proxies /api/accounts to the Mock API, which returns the seed', async () => {
    const res = await fetch(`${base}/api/accounts`);
    assert.equal(res.status, 200);
    const rows = await res.json();
    assert.ok(Array.isArray(rows) && rows.length > 0, 'the seed has accounts');
    assert.ok(rows.some((r) => r.id === 1));
  });

  it('proxies the query string and the headers of a paged request', async () => {
    const res = await fetch(`${base}/api/accounts?_page=1&_limit=2`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).length, 2);
    assert.ok(Number(res.headers.get('x-total-count')) > 2);
  });

  it('proxies a custom endpoint, with its 200 and its 400', async () => {
    const res = await fetch(`${base}/api/policies/check-unique?policyNo=NOPE-0000`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { unique: true });
    const bad = await fetch(`${base}/api/policies/check-unique`);
    assert.equal(bad.status, 400);
  });

  it('never answers /api with the app', async () => {
    const res = await fetch(`${base}/api/nothing-here`);
    assert.equal(res.status, 404);
    assert.doesNotMatch(res.headers.get('content-type') ?? '', /text\/html/);
  });

  it('does not serve files outside the build folder', async () => {
    const res = await fetch(`${base}/..%2F..%2Fpackage.json`);
    assert.notEqual(res.status, 200);
  });
});
