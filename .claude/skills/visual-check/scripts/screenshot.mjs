// stack: angular
// screenshot: app screenshots matching Design Region tiles, laid side by side with them
// (template-spec R-SKILL-04, R-PAR-04). Runs in a checkout where T-01 is built: it uses the
// project's own Playwright and its `start` and `start:api` scripts, on the checkout's ports
// (`.env.ports` through env-ports.mjs, or the defaults). It starts its own servers, and stops
// them before it exits.
//   node .claude/skills/visual-check/scripts/screenshot.mjs --shot /dashboard=D-DASH.header,D-DASH.nav
//   node .claude/skills/visual-check/scripts/screenshot.mjs --shot /dashboard=D-DASH.work-queue --shot /accounts/1=D-ACCT.header
// Options: --wait-for <css selector> (wait for it before each shot), --root <checkout>.
// Writes, per region (and per part when a region is taller than 1,930 px), into
// specs/.render/: <D-ID>.png (the design tile), <D-ID>.app.png (the app at 1920 width, same
// crop) and <D-ID>.compare.png (the two side by side). Prints JSON. Exit 2: a port is busy,
// or a server didn't start (an `env` problem).

import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { renderTiles, tileNames } from './render-tiles.mjs';
import { busyPorts, describeHolders, listening, killListeners } from '../../../pipeline/lib/ports.mjs';

const WIDTH = 1920;
const START_TIMEOUT_MS = 180000;

class EnvError extends Error {}

/** `--shot /route=D-A,D-B` → { route, regions } */
export function parseShot(text) {
  const i = text.indexOf('=');
  if (i < 1) throw new Error(`--shot is "<route>=<D-ID>[,<D-ID>…]", not "${text}"`);
  const route = text.slice(0, i).trim();
  const regions = text.slice(i + 1).split(',').map((s) => s.trim()).filter(Boolean);
  if (!route.startsWith('/') || !regions.length) throw new Error(`--shot is "<route>=<D-ID>[,<D-ID>…]", not "${text}"`);
  return { route, regions };
}

/** PORT and API_PORT as env-ports.mjs resolves them in this checkout. */
function checkoutPorts(root) {
  const r = spawnSync(process.execPath, ['env-ports.mjs'], { cwd: root, encoding: 'utf8' });
  const app = Number(/^PORT=(\d+)/m.exec(r.stdout || '')?.[1]);
  const api = Number(/^API_PORT=(\d+)/m.exec(r.stdout || '')?.[1]);
  if (r.status !== 0 || !app || !api) throw new EnvError(`env-ports.mjs failed in ${root}: ${(r.stderr || '').trim() || 'no ports printed'}`);
  return { app, api };
}

function startServer(root, script, logFile) {
  const out = [];
  const child = spawn('npm', ['run', script], { cwd: root, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NG_CLI_ANALYTICS: 'false' } });
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out.push(String(d)); });
  child.on('exit', () => writeFileSync(logFile, out.join('')));
  return { child, log: () => out.join('').split('\n').slice(-15).join('\n') };
}

async function stopServer(server) {
  if (!server || server.child.exitCode !== null) return;
  try { process.kill(-server.child.pid, 'SIGTERM'); } catch { /* gone */ }
  for (let i = 0; i < 50 && server.child.exitCode === null; i++) await new Promise((r) => setTimeout(r, 100));
  try { process.kill(-server.child.pid, 'SIGKILL'); } catch { /* gone */ }
}

async function waitForPort(port, server, name) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await listening(port)) return;
    if (server.child.exitCode !== null) throw new EnvError(`${name} exited before listening on ${port}:\n${server.log()}`);
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new EnvError(`${name} didn't listen on ${port} within ${START_TIMEOUT_MS / 1000} s:\n${server.log()}`);
}

function compareHtml(tile, app, region) {
  const fig = (label, src) => `<figure style="margin:0"><figcaption style="font:600 20px system-ui;color:#fff;padding:8px 0">${label}</figcaption><img src="${pathToFileURL(src).href}" style="display:block;outline:1px solid #f0f"></figure>`;
  return `<!doctype html><html><body style="margin:0;padding:16px;background:#555;display:inline-block"><div style="font:600 22px system-ui;color:#fff;margin-bottom:8px">${region}</div><div style="display:flex;gap:24px;align-items:flex-start">${fig('design', tile)}${fig('app', app)}</div></body></html>`;
}

export async function screenshots(root, shots, { waitFor = null } = {}) {
  const require = createRequire(join(root, 'package.json'));
  let playwrightPath;
  try { playwrightPath = require.resolve('@playwright/test'); } catch {
    throw new EnvError(`no @playwright/test in ${root}/node_modules: run this in a checkout where T-01 is built and npm ci has run`);
  }
  if (!existsSync(join(root, 'env-ports.mjs'))) throw new EnvError(`no env-ports.mjs in ${root}: run this in a checkout where T-01 is built`);

  const ids = [...new Set(shots.flatMap((s) => s.regions))];
  const { tiles, notes } = await renderTiles(root, { pages: false, regions: true, only: ids });
  const byRegion = new Map();
  for (const t of tiles) byRegion.set(t.id, [...(byRegion.get(t.id) || []), t]);
  const missing = ids.filter((id) => !byRegion.has(id));
  if (missing.length) throw new Error(`no design tile for ${missing.join(', ')}: ${notes.join('; ') || 'not in the Spec'}`);

  const ports = checkoutPorts(root);
  const busy = await busyPorts([ports.app, ports.api]);
  if (busy.length) {
    throw new EnvError(busy.map((b) => `port ${b.port} is held by ${describeHolders(b.holders)}`).join('; ') +
      '. visual-check starts its own servers: stop that process (it may be a leftover server of yours) and run again.');
  }

  const out = join(root, 'specs', '.render');
  mkdirSync(out, { recursive: true });
  const api = startServer(root, 'start:api', join(out, 'start-api.log'));
  const app = startServer(root, 'start', join(out, 'start.log'));
  let browser;
  const results = [];
  try {
    await waitForPort(ports.api, api, 'npm run start:api');
    await waitForPort(ports.app, app, 'npm start');
    const { chromium } = require(playwrightPath);
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: WIDTH, height: 1080 }, deviceScaleFactor: 1 });
    for (const shot of shots) {
      await page.goto(`http://localhost:${ports.app}${shot.route}`, { waitUntil: 'networkidle', timeout: START_TIMEOUT_MS });
      if (waitFor) await page.waitForSelector(waitFor, { timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);
      const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      for (const id of shot.regions) {
        const parts = byRegion.get(id);
        const appNames = tileNames(`${id}.app`, parts.length);
        const cmpNames = tileNames(`${id}.compare`, parts.length);
        for (let i = 0; i < parts.length; i++) {
          const c = parts[i].crop;
          const appPath = join(out, appNames[i]);
          const note = c.y + c.h > pageHeight ? `the page is ${pageHeight} px tall, shorter than the crop's bottom edge (${c.y + c.h})` : null;
          await page.screenshot({ path: appPath, fullPage: true, animations: 'disabled', clip: { x: c.x, y: c.y, width: c.w, height: Math.max(1, Math.min(c.h, pageHeight - c.y)) } });
          const htmlPath = join(out, `.compare-${process.pid}.html`);
          writeFileSync(htmlPath, compareHtml(join(root, parts[i].path), appPath, `${id}${parts.length > 1 ? ` (${i + 1}/${parts.length})` : ''} · ${shot.route} · ${c.x}, ${c.y}, ${c.w}, ${c.h}`));
          const cmp = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
          await cmp.goto(pathToFileURL(htmlPath).href);
          await cmp.evaluate(() => Promise.all([...document.images].map((im) => im.decode())));
          const cmpPath = join(out, cmpNames[i]);
          await cmp.locator('body').screenshot({ path: cmpPath });
          await cmp.close();
          rmSync(htmlPath, { force: true });
          results.push({ region: id, ...(parts.length > 1 ? { part: i + 1 } : {}), route: shot.route, crop: c, tile: parts[i].path, app: relative(root, appPath), compare: relative(root, cmpPath), ...(note ? { note } : {}) });
        }
      }
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    await stopServer(app);
    await stopServer(api);
    for (const port of [ports.app, ports.api]) if (await listening(port)) await killListeners(port);
  }
  const left = await busyPorts([ports.app, ports.api]);
  if (left.length) throw new EnvError(`servers still listening after the run: ${left.map((b) => `${b.port} (${describeHolders(b.holders)})`).join(', ')}`);
  return { ports, shots: results, notes };
}

async function main() {
  const { values } = parseArgs({
    options: {
      shot: { type: 'string', multiple: true },
      'wait-for': { type: 'string' },
      root: { type: 'string' },
    },
  });
  if (!values.shot?.length) throw new Error('usage: screenshot.mjs --shot <route>=<D-ID>[,<D-ID>…] [--shot …] [--wait-for <css>]');
  const root = values.root || spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();
  const result = await screenshots(root, values.shot.map(parseShot), { waitFor: values['wait-for'] || null });
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((e) => {
    process.stderr.write(`screenshot: ${e instanceof EnvError ? 'env: ' : ''}${e.message}\n`);
    process.exit(e instanceof EnvError ? 2 : 1);
  });
}
