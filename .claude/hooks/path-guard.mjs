// path guard, grown into the agent guard (PreToolUse in every agent's front matter;
// template-spec R-HOOK-08, and R-AGENT-03 with fact A-15's fallback).
// - Edit|Write|MultiEdit|NotebookEdit (scaffolder, implementer): an agent edits only
//   inside a Ticket worktree or the system's temporary folder (the session scratchpad,
//   B-63), never the main checkout. Bash writes aren't covered here (the git hooks are).
// - Bash (all three agents): blocks the two commands that mark a PR ready, which only
//   /build's main session runs, and pkill, killall and kill, which would stop other
//   Tickets' servers (B-64): servers stop only through `ticket-worktree --stop-servers`. Agent `disallowedTools` can't do this: an entry such as
//   `Bash(gh pr ready*)` removes the whole Bash tool (A-15, probed with CLI 2.1.325).
// A guardrail, not a security boundary.

import { join, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { realpathSync } from 'node:fs';
import { isMain, readHookInput, block, projectDir, targetPath } from '../pipeline/lib/hookio.mjs';
import { shellCommands } from './guard-approvals.mjs';

const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];

export function insideWorktrees(path, root) {
  const base = join(root, '.claude', 'worktrees') + sep;
  return path.startsWith(base) && path.length > base.length;
}

/** The system's temporary folders, where Claude Code keeps each session's scratchpad. */
export function tempRoots() {
  const roots = new Set(['/tmp', '/private/tmp', tmpdir()]);
  try { roots.add(realpathSync(tmpdir())); } catch { /* keep the others */ }
  return [...roots].map((r) => r.replace(/[\\/]+$/, '') + sep);
}

/** True for a path under the system's temporary folder (B-63). */
export function insideTemp(path, roots = tempRoots()) {
  return roots.some((r) => path.startsWith(r) && path.length > r.length);
}

const KILLS = new Set(['pkill', 'killall', 'kill']);
const WRAPPERS = new Set(['sudo', 'xargs', 'env', 'nohup', 'timeout', 'exec', 'command', 'time', 'nice']);
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;

/**
 * The kill a Bash command runs (`pkill`, `killall`, `kill`), in any of its simple commands,
 * directly or through a wrapper such as `sudo` or `xargs`; null when there is none (B-64).
 * A word that is only an argument (`grep killall notes.md`) doesn't count.
 */
export function killsProcesses(command) {
  for (const tokens of shellCommands(String(command || ''))) {
    const words = tokens.filter((t) => t.word !== undefined).map((t) => t.word);
    let i = 0;
    while (i < words.length && ASSIGNMENT.test(words[i])) i++;
    while (i < words.length) {
      const name = words[i].split('/').pop();
      if (KILLS.has(name)) return name;
      if (!WRAPPERS.has(name)) break;
      i++;
      while (i < words.length && (words[i].startsWith('-') || ASSIGNMENT.test(words[i]) || (name === 'timeout' && /^\d/.test(words[i])))) i++;
    }
  }
  return null;
}

/** True when a Bash command would mark a PR ready (`gh pr ready`, `ticket-mark … ready`). */
export function marksReady(command) {
  const text = String(command || '');
  return /\bgh\s+(?:-\S+\s+(?:\S+\s+)?)*pr\s+ready\b/.test(text)
    || /ticket-mark\.mjs["']?\s+ready\b/.test(text);
}

async function main() {
  const input = await readHookInput();
  if (input.tool_name === 'Bash') {
    if (marksReady(input.tool_input?.command)) {
      block('agent guard: marking a PR ready is /build\'s step, taken with `ticket-mark ready` after a reviewer pass. Leave the PR a draft and finish with your report block.');
    }
    const kill = killsProcesses(input.tool_input?.command);
    if (kill) {
      block(`agent guard: \`${kill}\` can stop the servers of other Tickets running at the same time. Stop your own servers with \`node .claude/pipeline/ticket-worktree.mjs --stop-servers T-NN\`, which stops only what listens on your worktree's two ports.`);
    }
    return;
  }
  if (!EDIT_TOOLS.includes(input.tool_name)) return;
  const root = projectDir(input);
  const path = targetPath(input);
  if (!path || insideWorktrees(path, root) || insideTemp(path)) return;
  block(`path guard: ${path} is outside the Ticket worktrees and the temporary folder. Edit files by their absolute path inside ${join(root, '.claude', 'worktrees', 'T-NN')}/, the worktree /build gave you.`);
}

if (isMain(import.meta.url)) await main();
