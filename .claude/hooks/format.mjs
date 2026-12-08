// stack: angular
// format (PostToolUse on Edit|Write|MultiEdit; template-spec R-HOOK-06).
// Formats the edited file with the formatter of the checkout that owns it. Silent on
// success. Skips specs/ (so the approval block is never reformatted) and does nothing
// before T-01 has installed the formatter.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { isMain, readHookInput, targetPath } from '../pipeline/lib/hookio.mjs';

/** The checkout (main or worktree) a file belongs to: the nearest folder holding `.git`. */
export function owningCheckout(file) {
  let dir = dirname(file);
  while (true) {
    if (existsSync(join(dir, '.git'))) return dir;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

/** The format command from stack.json (`format`: [bin, ...args]), else Prettier. */
export function formatCommand(projectRoot) {
  const stackDir = join(projectRoot, '.claude', 'stack');
  if (existsSync(stackDir)) {
    for (const s of readdirSync(stackDir)) {
      try {
        const cfg = JSON.parse(readFileSync(join(stackDir, s, 'stack.json'), 'utf8'));
        if (Array.isArray(cfg.format) && cfg.format.length) return cfg.format;
      } catch { /* no stack.json here */ }
    }
  }
  return ['node_modules/.bin/prettier', '--write', '--ignore-unknown'];
}

async function main() {
  const input = await readHookInput();
  if (!['Edit', 'Write', 'MultiEdit'].includes(input.tool_name)) return;
  const file = targetPath(input);
  if (!file || !existsSync(file)) return;
  const checkout = owningCheckout(file);
  if (!checkout) return;
  const rel = relative(checkout, file).split(sep).join('/');
  if (rel.startsWith('specs/') || rel.startsWith('..')) return;
  const projectRoot = process.env.CLAUDE_PROJECT_DIR || checkout;
  const [bin, ...args] = formatCommand(projectRoot);
  const binPath = join(checkout, bin);
  if (!existsSync(binPath)) return; // before T-01: nothing to format with
  const r = spawnSync(binPath, [...args, rel], { cwd: checkout, encoding: 'utf8' });
  if (r.status !== 0) {
    // PostToolUse can't undo the edit; report without blocking.
    process.stderr.write(`format: ${bin} failed on ${rel}: ${(r.stderr || r.stdout || '').trim().split('\n')[0]}\n`);
    process.exit(1);
  }
}

if (isMain(import.meta.url)) await main();
