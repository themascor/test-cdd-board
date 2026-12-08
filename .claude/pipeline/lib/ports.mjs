// Per-worktree ports (template-spec R-PAR-01..03, R-PAR-05). Nothing is stored: a
// Ticket's ports follow from its number, and `.env.ports` only hands them to the app.

import { spawnSync } from 'node:child_process';
import { createConnection } from 'node:net';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const APP_BASE = 4200;
export const API_BASE = 3200;

/** The app and Mock API ports of a Ticket's worktree: 4200 + NN and 3200 + NN. */
export function ticketPorts(ticket) {
  const m = /^T-(\d{2,})$/.exec(ticket || '');
  if (!m) throw new Error(`not a Ticket ID: ${ticket}`);
  const nn = Number(m[1]);
  return { app: APP_BASE + nn, api: API_BASE + nn };
}

/** The `.env.ports` text (R-PAR-02). */
export const portsFileText = ({ app, api }) => `PORT=${app}\nAPI_PORT=${api}\n`;

/** Ports listed in a worktree's `.env.ports` ([] without the file). */
export function worktreePorts(dir) {
  try {
    const text = readFileSync(join(dir, '.env.ports'), 'utf8');
    return [...text.matchAll(/^(?:PORT|API_PORT)=(\d+)\s*$/gm)].map((m) => Number(m[1]));
  } catch { return []; }
}

/** True when something accepts connections on localhost:port (IPv4 or IPv6). */
export function listening(port, timeoutMs = 400) {
  const tryHost = (host) => new Promise((resolve) => {
    const s = createConnection({ host, port });
    const done = (v) => { s.destroy(); resolve(v); };
    s.setTimeout(timeoutMs, () => done(false));
    s.once('connect', () => done(true));
    s.once('error', () => done(false));
  });
  return tryHost('127.0.0.1').then((v) => v || tryHost('::1'));
}

/** Processes listening on a TCP port, through lsof: [{pid, command}] ([] when none or no lsof). */
export function portHolders(port) {
  const r = spawnSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fpc'], { encoding: 'utf8' });
  if (r.error || !r.stdout) return [];
  const out = [];
  let cur = null;
  for (const line of r.stdout.split('\n')) {
    if (line.startsWith('p')) { cur = { pid: Number(line.slice(1)), command: '' }; out.push(cur); }
    else if (line.startsWith('c') && cur) cur.command = line.slice(1);
  }
  return out;
}

/** "node (pid 123)" for each holder, or "an unknown process". */
export function describeHolders(holders) {
  return holders.length ? holders.map((h) => `${h.command || 'process'} (pid ${h.pid})`).join(', ') : 'an unknown process';
}

/** Ports among `ports` that are taken, each with who holds it. */
export async function busyPorts(ports) {
  const out = [];
  for (const port of ports) {
    if (await listening(port)) out.push({ port, holders: portHolders(port) });
  }
  return out;
}

/** Stop whatever listens on `port` (SIGTERM, then SIGKILL after a grace period). Returns the pids. */
export async function killListeners(port, graceMs = 1500) {
  const pids = portHolders(port).map((h) => h.pid).filter((p) => p && p !== process.pid);
  for (const pid of pids) { try { process.kill(pid, 'SIGTERM'); } catch { /* already gone */ } }
  const deadline = Date.now() + graceMs;
  while (pids.length && Date.now() < deadline && await listening(port, 200)) await new Promise((r) => setTimeout(r, 100));
  for (const pid of pids) { try { process.kill(pid, 0); process.kill(pid, 'SIGKILL'); } catch { /* exited */ } }
  return pids;
}
