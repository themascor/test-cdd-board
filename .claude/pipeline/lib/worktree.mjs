// Ticket worktrees and branches (template-spec R-GIT-01, -02, -08, -09; R-PAR-01..03,
// -05, -07, -08; R-INIT-07). Worktrees live at .claude/worktrees/T-NN/, named by
// Ticket ID so a title change never moves them.

import { spawnSync } from 'node:child_process';
import { existsSync, copyFileSync, writeFileSync, statSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { envError, refuse } from './cli.mjs';
import { ticketPorts, portsFileText, worktreePorts, busyPorts, describeHolders, killListeners } from './ports.mjs';
import { prsForTicket } from './github.mjs';

const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0 && !r.error, out: (r.stdout || '').trim(), err: (r.stderr || r.error?.message || '').trim() };
};
const git = (args, cwd) => run('git', ['-c', 'core.quotePath=false', ...args], cwd);
const samePath = (a, b) => { try { return realpathSync(a) === realpathSync(b); } catch { return a === b; } };
const tail = (text, n = 15) => text.split('\n').slice(-n).join('\n');

/** Kebab-case slug from a Ticket title, cut at a word boundary to at most `max` characters (R-GIT-02). */
export function slugify(title, max = 40) {
  const words = (title || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  let slug = '';
  for (const w of words) {
    const next = slug ? `${slug}-${w}` : w;
    if (next.length > max) break;
    slug = next;
  }
  return slug || (words[0] || 'ticket').slice(0, max);
}

export const branchPrefix = (ticket) => `ticket/${ticket}-`;
export const branchName = (ticket, title) => `${branchPrefix(ticket)}${slugify(title)}`;
export const worktreePath = (root, ticket) => join(root, '.claude', 'worktrees', ticket);

/** Registered worktrees: [{path, branch}] from `git worktree list --porcelain`. */
export function listWorktrees(root) {
  const r = git(['worktree', 'list', '--porcelain'], root);
  if (!r.ok) return [];
  return r.out.split('\n\n').map((block) => ({
    path: /^worktree (.+)$/m.exec(block)?.[1] || '',
    branch: (/^branch refs\/heads\/(.+)$/m.exec(block)?.[1]) || null,
  })).filter((w) => w.path);
}

/** Branch names for a Ticket, local and on origin, matched on the `ticket/T-NN-` prefix. */
export function ticketBranches(root, ticket) {
  const local = git(['for-each-ref', '--format=%(refname:lstrip=2)', `refs/heads/${branchPrefix(ticket)}*`], root).out;
  const remote = git(['for-each-ref', '--format=%(refname:lstrip=3)', `refs/remotes/origin/${branchPrefix(ticket)}*`], root).out;
  const split = (s) => s.split('\n').filter(Boolean);
  return { local: split(local), remote: split(remote) };
}

/** True when `node_modules` is missing or older than the lockfile. */
function needsInstall(dir) {
  const lock = join(dir, 'package-lock.json');
  if (!existsSync(lock)) return false;
  const marker = join(dir, 'node_modules', '.package-lock.json');
  if (!existsSync(marker)) return true;
  return statSync(lock).mtimeMs > statSync(marker).mtimeMs;
}

/** npm ci with one retry (R-PAR-08), then the Playwright browser (R-PAR-07). */
function install(dir, notes) {
  if (!needsInstall(dir)) return;
  const args = ['ci', '--prefer-offline', '--no-audit', '--no-fund'];
  let r = run('npm', args, dir);
  if (!r.ok) {
    notes.push('npm ci failed once; retried');
    r = run('npm', args, dir);
    if (!r.ok) throw envError(`npm ci failed twice in ${dir}:\n${tail(r.err || r.out)}`);
  }
  if (existsSync(join(dir, 'node_modules', '.bin', 'playwright'))) {
    const p = run('npx', ['playwright', 'install', 'chromium'], dir);
    if (!p.ok) throw envError(`npx playwright install chromium failed in ${dir}:\n${tail(p.err || p.out)}`);
  }
}

/**
 * Create or reuse a Ticket's worktree. A new branch starts from a freshly fetched
 * origin/main (R-GIT-01); an existing branch, local or remote, is checked out as it is.
 * Returns {ticket, path, branch, ports, created, notes}. Throws `env` errors.
 */
export async function ensureWorktree(root, ticket, title, { installDeps = true } = {}) {
  const ports = ticketPorts(ticket);
  const clash = await busyPorts([ports.app, ports.api]);
  if (clash.length) {
    throw envError(clash.map((c) => `port ${c.port} (for ${ticket}) is held by ${describeHolders(c.holders)}`).join('; ') + '. Stop it, then start the Ticket again.');
  }

  const path = worktreePath(root, ticket);
  const notes = [];
  let created = false;
  let branch;
  const registered = listWorktrees(root).find((w) => samePath(w.path, path));
  if (registered && existsSync(path)) {
    branch = registered.branch;
    if (!branch?.startsWith(branchPrefix(ticket))) throw envError(`${path} is on ${branch || 'a detached HEAD'}, not a ${branchPrefix(ticket)}… branch.`);
  } else {
    if (existsSync(path)) throw envError(`${path} exists but is not a git worktree. Move it away, then start the Ticket again.`);
    git(['worktree', 'prune'], root);
    const fetched = git(['fetch', '--prune', 'origin'], root);
    if (!fetched.ok) throw envError(`git fetch origin failed: ${tail(fetched.err, 5)}`);
    const { local, remote } = ticketBranches(root, ticket);
    const names = [...new Set([...local, ...remote])];
    if (names.length > 1) throw envError(`several branches match ${branchPrefix(ticket)}: ${names.join(', ')}. Delete the stale ones.`);
    let r;
    if (local.length) {
      branch = local[0];
      r = git(['worktree', 'add', path, branch], root);
    } else if (remote.length) {
      branch = remote[0];
      r = git(['worktree', 'add', '--track', '-b', branch, path, `origin/${branch}`], root);
    } else {
      branch = branchName(ticket, title);
      // --no-track: the branch's upstream is set by its first push, never origin/main.
      r = git(['worktree', 'add', '--no-track', '-b', branch, path, 'origin/main'], root);
      created = true;
    }
    if (!r.ok) throw envError(`git worktree add failed: ${tail(r.err, 5)}`);
    if (!created) notes.push(`checked out the existing branch ${branch}`);
  }

  // .env first, then .env.ports, a separate file so copying .env never overwrites it (R-PAR-02, R-INIT-07).
  if (existsSync(join(root, '.env'))) copyFileSync(join(root, '.env'), join(path, '.env'));
  writeFileSync(join(path, '.env.ports'), portsFileText(ports));
  if (installDeps) install(path, notes);
  return { ticket, path, branch, ports, created, notes };
}

/** True when the worktree has uncommitted changes (untracked files included, ignored ones not). */
export function worktreeDirty(path) {
  const r = git(['status', '--porcelain'], path);
  return !r.ok || r.out.length > 0;
}

/**
 * Remove one Ticket's worktree and local branch, stopping its servers first (R-PAR-05).
 * Never removes a worktree with uncommitted changes. The remote branch is kept.
 * Returns {ticket, removed, reason}.
 */
export async function removeWorktree(root, ticket) {
  const path = worktreePath(root, ticket);
  if (!existsSync(path)) return { ticket, removed: false, reason: 'no worktree' };
  if (worktreeDirty(path)) return { ticket, removed: false, reason: 'uncommitted changes' };
  const branch = listWorktrees(root).find((w) => samePath(w.path, path))?.branch || null;
  const ports = worktreePorts(path);
  for (const port of ports.length ? ports : Object.values(ticketPorts(ticket))) await killListeners(port);
  const r = git(['worktree', 'remove', '--force', path], root);
  if (!r.ok) return { ticket, removed: false, reason: `git worktree remove failed: ${tail(r.err, 3)}` };
  if (branch) git(['branch', '-D', branch], root);
  return { ticket, removed: true, branch };
}

/**
 * Stop whatever listens on a Ticket worktree's two ports (R-AGENT-14), so an agent can
 * free them through an allowed command. Ports come from its `.env.ports`, else from the
 * Ticket number. Returns {ticket, stopped: [{port, pids}]}, listing only busy ports.
 */
export async function stopServers(root, ticket) {
  const listed = worktreePorts(worktreePath(root, ticket));
  const stopped = [];
  for (const port of listed.length ? listed : Object.values(ticketPorts(ticket))) {
    const pids = await killListeners(port);
    if (pids.length) stopped.push({ port, pids });
  }
  return { ticket, stopped };
}

/**
 * Prune worktrees whose Ticket has no open PR but a merged or closed one (R-GIT-09).
 * `repoState` is the GitHub state from fetchRepoState. Returns one result per worktree.
 */
export async function pruneWorktrees(root, repoState) {
  const results = [];
  for (const w of listWorktrees(root)) {
    const m = /[\\/]\.claude[\\/]worktrees[\\/](T-\d{2,})$/.exec(w.path);
    if (!m) continue;
    const ticket = m[1];
    const prs = prsForTicket(repoState, ticket);
    if (!prs.length) { results.push({ ticket, removed: false, reason: 'no PR yet' }); continue; }
    if (prs.some((p) => p.state === 'OPEN')) { results.push({ ticket, removed: false, reason: 'PR open' }); continue; }
    results.push(await removeWorktree(root, ticket));
  }
  git(['worktree', 'prune'], root);
  return results;
}

/** Fail unless `ticket` looks like T-NN. */
export function assertTicketId(ticket) {
  if (!/^T-\d{2,}$/.test(ticket || '')) throw refuse(`expected a Ticket ID like T-03, got "${ticket ?? ''}"`);
}
