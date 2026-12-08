// Local facts pipeline-status reads: Brief files, worktrees, document times, test names.
// No network.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep, basename, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { AC_ID } from './markdown.mjs';

/** Run git; returns trimmed stdout, or null on failure. Paths come unquoted (core.quotePath=false, B-56). */
export function git(args, cwd) {
  const r = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

/**
 * The project root: $CLAUDE_PROJECT_DIR, else the main checkout (also from inside a
 * Ticket worktree, whose shared .git lives in the main checkout), else cwd.
 */
export function projectRoot(cwd = process.cwd()) {
  if (process.env.CLAUDE_PROJECT_DIR) return process.env.CLAUDE_PROJECT_DIR;
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], cwd);
  if (common && basename(common) === '.git') return dirname(common);
  return git(['rev-parse', '--show-toplevel'], cwd) || cwd;
}

/** `owner/name` of the `origin` remote on github.com, or null. */
export function githubRepo(root) {
  const url = git(['config', '--get', 'remote.origin.url'], root); // raw: an insteadOf rewrite doesn't hide the repo
  const m = url && url.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
  return m ? { owner: m[1], name: m[2] } : null;
}

export const RESERVED = new Set(['spec.md', 'plan.md']);

/** Brief files in specs/ with their sha256 (R-STATE-04): everything except spec.md, plan.md, .render/ and dotfiles. */
export function briefFiles(root) {
  const dir = join(root, 'specs');
  if (!existsSync(dir)) return [];
  const out = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = join(d, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      const rel = relative(root, full).split(sep).join('/');
      if (d === dir && RESERVED.has(entry.name)) continue;
      out.push({ path: rel, sha256: createHash('sha256').update(readFileSync(full)).digest('hex') });
    }
  };
  walk(dir);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/** Read a file, or null. */
export function readText(path) {
  try { return readFileSync(path, 'utf8'); } catch { return null; }
}

/**
 * When a document last changed, as UTC ISO (comparable as a string with GitHub's
 * timestamps): its last commit time, or its mtime when it has uncommitted edits.
 */
export function documentTime(root, relPath) {
  const full = join(root, relPath);
  if (!existsSync(full)) return null;
  const dirty = git(['status', '--porcelain', '--', relPath], root);
  if (dirty) return statSync(full).mtime.toISOString();
  const committed = git(['log', '-1', '--format=%cI', '--', relPath], root);
  return committed ? new Date(committed).toISOString() : statSync(full).mtime.toISOString();
}

/** Ticket worktrees under .claude/worktrees/T-NN/, with uncommitted files and their latest mtime. */
export function worktrees(root) {
  const base = join(root, '.claude', 'worktrees');
  if (!existsSync(base)) return [];
  const out = [];
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^T-\d{2,}$/.test(entry.name)) continue;
    const path = join(base, entry.name);
    const status = git(['status', '--porcelain'], path);
    const files = status ? status.split('\n').map((l) => l.slice(3).trim()).filter(Boolean) : [];
    let latest = null;
    for (const f of files) {
      try {
        const t = statSync(join(path, f)).mtime.toISOString();
        if (!latest || t > latest) latest = t;
      } catch { /* deleted file */ }
    }
    out.push({ ticket: entry.name, path, dirty: files.length > 0, changedFiles: files, latestChange: latest });
  }
  return out;
}

// --- test-name index (shared with ac-trace, R-DONE-02) ---

const DEFAULT_GLOBS = ['src/**/*.spec.ts', 'src/**/*.test.ts', 'e2e/**/*.spec.ts'];

/** Test-file globs from .claude/stack/<stack>/stack.json (`testGlobs`), else the defaults. */
export function testGlobs(root) {
  const stackDir = join(root, '.claude', 'stack');
  if (existsSync(stackDir)) {
    for (const s of readdirSync(stackDir)) {
      const cfg = readText(join(stackDir, s, 'stack.json'));
      if (cfg) {
        try {
          const globs = JSON.parse(cfg).testGlobs;
          if (Array.isArray(globs) && globs.length) return globs;
        } catch { /* fall through to defaults */ }
      }
    }
  }
  return DEFAULT_GLOBS;
}

/** Turn a `**`/`*` glob into a RegExp over `/`-separated relative paths. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') { re += '(?:.*/)?'; i += glob[i + 2] === '/' ? 2 : 1; continue; }
    if (c === '*') { re += '[^/]*'; continue; }
    re += /[.+?^${}()|[\]\\]/.test(c) ? '\\' + c : c;
  }
  return new RegExp('^' + re + '$');
}

/** Files under root matching any glob, skipping node_modules, dotfolders and worktrees. */
export function findFiles(root, globs) {
  const res = globs.map(globToRegExp);
  const out = [];
  const walk = (d) => {
    let entries;
    try { entries = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const full = join(d, e.name);
      if (e.isDirectory()) { walk(full); continue; }
      const rel = relative(root, full).split(sep).join('/');
      if (res.some((r) => r.test(rel))) out.push(rel);
    }
  };
  walk(root);
  return out.sort();
}

const TEST_CALL = /\b(?:it|test|describe)(?:\.\w+)*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;

/** Test names in a source text. */
export function testNames(source) {
  return [...source.matchAll(TEST_CALL)].map((m) => m[2]);
}

/** Map of AC ID → [{file, name}] for every test name that cites it. */
export function testNameIndex(root, globs = testGlobs(root)) {
  const index = new Map();
  for (const file of findFiles(root, globs)) {
    const src = readText(join(root, file)) || '';
    for (const name of testNames(src)) {
      for (const id of name.match(AC_ID) || []) {
        if (!index.has(id)) index.set(id, []);
        index.get(id).push({ file, name });
      }
    }
  }
  return index;
}
