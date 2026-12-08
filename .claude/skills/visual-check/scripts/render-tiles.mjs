#!/usr/bin/env node
// render-tiles: renders the Brief's designs as PNG tiles into specs/.render/ of the current
// checkout, through system Chrome headless (template-spec R-SKILL-04). Zero dependencies:
// Chrome is driven over the DevTools protocol with Node's built-in WebSocket.
//   node .claude/skills/visual-check/scripts/render-tiles.mjs                 pages and Design Regions
//   node .claude/skills/visual-check/scripts/render-tiles.mjs --pages         whole designs only
//   node .claude/skills/visual-check/scripts/render-tiles.mjs --regions D-DASH.header,D-DASH.nav
// Options: --force (render even when fresh), --root <checkout>. Prints JSON: one entry per tile.
//
// Pages: specs/.render/pages/<design>[-N].png, the full design width, cut into tiles at most
// 1,930 px tall. Regions: specs/.render/<D-ID>[-N].png, from the crops in the Spec's Design
// references table. A tile is rendered when it is missing, older than its design file, or its
// crop changed (recorded in specs/.render/manifest.json). Tiles are never shared between checkouts.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { section, tableRows, unstrike } from '../../../pipeline/lib/markdown.mjs';

export const MAX_TILE = 1930;
const DESIGN_EXT = new Set(['.svg', '.pdf']);

// ---------- pure parts (self-tested) ----------

/** Split a rectangle into tiles at most `max` px tall, as even as possible. */
export function tilePlan(crop, max = MAX_TILE) {
  const n = Math.max(1, Math.ceil(crop.h / max));
  const out = [];
  let y = crop.y;
  for (let i = 0; i < n; i++) {
    const end = Math.round(crop.y + (crop.h * (i + 1)) / n);
    out.push({ x: crop.x, y, w: crop.w, h: end - y });
    y = end;
  }
  return out;
}

/** Tile file names for a base name: `base.png`, or `base-1.png`, `base-2.png` … when split. */
export const tileNames = (base, count) => (count === 1 ? [`${base}.png`] : Array.from({ length: count }, (_, i) => `${base}-${i + 1}.png`));

/** A design file's base name for its page tiles: lower-case, spaces and symbols as `-`. */
export const pageBase = (file) => basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';

/** The Design references table of a Spec: [{ id, file, crop | null, cropText }]. */
export function designRegions(specText) {
  const out = [];
  for (const c of tableRows(section(specText, 'Design references'))) {
    const id = /D-[A-Z0-9]+\.[a-z0-9-]+/.exec(unstrike(c[0] || ''))?.[0];
    if (!id) continue;
    const cropText = (c[2] || '').trim();
    const n = cropText.split(',').map((v) => Number(v.trim()));
    const crop = n.length === 4 && n.every(Number.isFinite) && n[2] > 0 && n[3] > 0 ? { x: n[0], y: n[1], w: n[2], h: n[3] } : null;
    out.push({ id, file: (c[1] || '').replace(/`/g, '').trim(), crop, cropText });
  }
  return out;
}

/** True when a tile must be (re)rendered. */
export function isStale({ tileExists, tileMtime, sourceMtime, recordedCrop, crop, force = false }) {
  if (force || !tileExists) return true;
  if (tileMtime < sourceMtime) return true;
  return JSON.stringify(recordedCrop || null) !== JSON.stringify(crop || null);
}

/** The size of an SVG in user units, from its viewBox (or width and height). */
export function svgSize(head) {
  const vb = /viewBox\s*=\s*["']([^"']+)["']/.exec(head)?.[1]?.split(/[\s,]+/).map(Number);
  if (vb && vb.length === 4 && vb.every(Number.isFinite)) return { w: vb[2], h: vb[3] };
  const w = Number(/\swidth\s*=\s*["']([\d.]+)/.exec(head)?.[1]);
  const h = Number(/\sheight\s*=\s*["']([\d.]+)/.exec(head)?.[1]);
  return Number.isFinite(w) && Number.isFinite(h) ? { w, h } : null;
}

// ---------- Chrome over the DevTools protocol ----------

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    join(process.env.HOME || '', 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
  ].filter(Boolean);
  for (const c of candidates) if (existsSync(c)) return c;
  for (const name of ['google-chrome', 'google-chrome-stable']) {
    const r = spawnSync('which', [name], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome() {
  const bin = findChrome();
  if (!bin) throw new Error('Google Chrome not found. Install it, or set CHROME_PATH to its binary.');
  const profile = mkdtempSync(join(tmpdir(), 'render-tiles-'));
  const proc = spawn(bin, [
    '--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--allow-file-access-from-files', 'about:blank',
  ], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) { proc.kill('SIGKILL'); throw new Error('Chrome did not start its DevTools port within 15 s'); }
  let text = '';
  for (let i = 0; i < 20 && !text.includes('\n'); i++) { text = readFileSync(portFile, 'utf8'); if (!text.includes('\n')) await sleep(50); }
  const [port, path] = text.trim().split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('cannot connect to Chrome DevTools')); });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(`${msg.error.message} (${msg.error.code})`)); else res(msg.result);
    } else if (msg.method) for (const l of listeners) l(msg);
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const n = ++id;
    pending.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const once = (method, sessionId, timeoutMs) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error(`timed out waiting for ${method}`)), timeoutMs);
    const l = (m) => { if (m.method === method && m.sessionId === sessionId) { clearTimeout(t); listeners.splice(listeners.indexOf(l), 1); res(m.params); } };
    listeners.push(l);
  });
  const close = async () => {
    try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* closing */ }
    try { ws.close(); } catch { /* closed */ }
    if (proc.exitCode === null) {
      const exited = new Promise((r) => proc.once('exit', r));
      proc.kill('SIGKILL');
      await Promise.race([exited, sleep(3000)]);
    }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* a temp folder; the OS clears it */ }
  };
  return { send, once, close };
}

/** Open a page showing one design at 1 px per design unit; returns { size, shot(clip) }. */
async function openDesign(chrome, root, file) {
  const ext = extname(file).toLowerCase();
  if (ext !== '.svg') throw new Error(`${relative(root, file)}: only SVG designs are rendered (read a PDF with the Read tool, which shows its pages)`);
  const size = svgSize(readFileSync(file, 'utf8').slice(0, 4000));
  if (!size) throw new Error(`${relative(root, file)}: no viewBox or width/height`);
  const html = join(dirname(file), '.render', `.view-${process.pid}.html`);
  writeFileSync(html, `<!doctype html><html><body style="margin:0;background:#fff"><img id="d" src="${pathToFileURL(file).href}" style="display:block;width:${size.w}px;height:${size.h}px"></body></html>`);
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => chrome.send(m, p, sessionId);
  await s('Page.enable');
  await s('Emulation.setDeviceMetricsOverride', { width: Math.ceil(size.w), height: Math.min(Math.ceil(size.h), 16000), deviceScaleFactor: 1, mobile: false });
  const loaded = chrome.once('Page.loadEventFired', sessionId, 60000);
  await s('Page.navigate', { url: pathToFileURL(html).href });
  await loaded;
  const ok = await s('Runtime.evaluate', { expression: "document.getElementById('d').decode().then(() => document.getElementById('d').naturalWidth > 0)", awaitPromise: true, returnByValue: true });
  rmSync(html, { force: true });
  if (!ok.result?.value) throw new Error(`${relative(root, file)}: Chrome could not decode the design`);
  return {
    size,
    shot: async (clip) => Buffer.from((await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: clip.x, y: clip.y, width: clip.w, height: clip.h, scale: 1 } })).data, 'base64'),
    close: () => chrome.send('Target.closeTarget', { targetId }),
  };
}

// ---------- the job ----------

/** Design files in specs/ (SVG and PDF Brief files). */
export function designFiles(root) {
  const dir = join(root, 'specs');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => !f.startsWith('.') && DESIGN_EXT.has(extname(f).toLowerCase())).map((f) => join(dir, f));
}

function resolveDesign(root, file) {
  for (const p of [join(root, 'specs', file), join(root, file)]) if (file && existsSync(p)) return p;
  return null;
}

/** Work out every tile wanted: [{ kind, id, source, crop, path }], plus notes for skipped items. */
export function plannedTiles(root, { pages = true, regions = true, only = null } = {}) {
  const tiles = [];
  const notes = [];
  const out = join(root, 'specs', '.render');
  if (pages) {
    for (const file of designFiles(root)) {
      if (extname(file).toLowerCase() !== '.svg') { notes.push(`${relative(root, file)}: not rendered (read a PDF with the Read tool, which shows its pages)`); continue; }
      const size = svgSize(readFileSync(file, 'utf8').slice(0, 4000));
      if (!size) { notes.push(`${relative(root, file)}: no viewBox or width/height`); continue; }
      const parts = tilePlan({ x: 0, y: 0, w: size.w, h: size.h });
      tileNames(pageBase(file), parts.length).forEach((name, i) => tiles.push({ kind: 'page', id: `${basename(file)}${parts.length > 1 ? ` ${i + 1}/${parts.length}` : ''}`, source: file, crop: parts[i], path: join(out, 'pages', name) }));
    }
  }
  if (regions) {
    const specPath = join(root, 'specs', 'spec.md');
    const list = existsSync(specPath) ? designRegions(readFileSync(specPath, 'utf8')) : [];
    if (!existsSync(specPath) && only) notes.push('no specs/spec.md, so no Design Regions');
    for (const r of list) {
      if (only && !only.includes(r.id)) continue;
      const source = resolveDesign(root, r.file);
      if (!source) { notes.push(`${r.id}: design file "${r.file}" not found in specs/`); continue; }
      if (!r.crop) { notes.push(`${r.id}: crop "${r.cropText}" is not four numbers, so no tile`); continue; }
      const parts = tilePlan(r.crop);
      tileNames(r.id, parts.length).forEach((name, i) => tiles.push({ kind: 'region', id: r.id, part: parts.length > 1 ? i + 1 : undefined, source, crop: parts[i], path: join(out, name) }));
    }
    if (only) for (const id of only) if (!list.some((r) => r.id === id)) notes.push(`${id}: not in the Spec's Design references table`);
  }
  return { tiles, notes };
}

/** Render every stale tile. Returns { tiles: [{ id, path, crop, rendered }], notes }. */
export async function renderTiles(root, options = {}) {
  const { tiles, notes } = plannedTiles(root, options);
  const out = join(root, 'specs', '.render');
  mkdirSync(join(out, 'pages'), { recursive: true });
  const manifestPath = join(out, 'manifest.json');
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  const key = (p) => relative(root, p);
  const stale = tiles.filter((t) => isStale({
    tileExists: existsSync(t.path),
    tileMtime: existsSync(t.path) ? statSync(t.path).mtimeMs : 0,
    sourceMtime: statSync(t.source).mtimeMs,
    recordedCrop: manifest[key(t.path)]?.crop,
    crop: t.crop,
    force: options.force,
  }));
  if (stale.length) {
    const chrome = await launchChrome();
    try {
      const bySource = new Map();
      for (const t of stale) bySource.set(t.source, [...(bySource.get(t.source) || []), t]);
      for (const [source, list] of bySource) {
        const page = await openDesign(chrome, root, source);
        for (const t of list) {
          const c = { x: Math.max(0, t.crop.x), y: Math.max(0, t.crop.y), w: Math.min(t.crop.w, page.size.w - Math.max(0, t.crop.x)), h: Math.min(t.crop.h, page.size.h - Math.max(0, t.crop.y)) };
          if (c.w <= 0 || c.h <= 0) { notes.push(`${t.id}: crop lies outside ${basename(source)} (${page.size.w} × ${page.size.h})`); t.skipped = true; continue; }
          if (c.w !== t.crop.w || c.h !== t.crop.h) notes.push(`${t.id}: crop clipped to the design's edge`);
          writeFileSync(t.path, await page.shot(c));
          manifest[key(t.path)] = { source: key(source), crop: t.crop };
          t.rendered = true;
        }
        await page.close();
      }
    } finally {
      await chrome.close();
    }
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  }
  return {
    tiles: tiles.filter((t) => !t.skipped).map((t) => ({ kind: t.kind, id: t.id, ...(t.part ? { part: t.part } : {}), path: key(t.path), crop: t.crop, rendered: Boolean(t.rendered) })),
    notes,
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      pages: { type: 'boolean', default: false },
      regions: { type: 'string' },
      force: { type: 'boolean', default: false },
      root: { type: 'string' },
    },
  });
  const root = values.root || spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd();
  const both = !values.pages && values.regions === undefined;
  const only = values.regions ? values.regions.split(',').map((s) => s.trim()).filter(Boolean) : null;
  const result = await renderTiles(root, { pages: both || values.pages, regions: both || values.regions !== undefined, only, force: values.force });
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((e) => { process.stderr.write(`render-tiles: ${e.message}\n`); process.exit(1); });
}
