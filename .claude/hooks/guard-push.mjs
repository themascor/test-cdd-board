// guard-push (PreToolUse on Bash; template-spec R-HOOK-05, O-01).
// Only documents under specs/ go straight to main. Code reaches main through a
// squash-merged Ticket PR. A guardrail, not a security boundary.

import { resolve, isAbsolute } from 'node:path';
import { spawnSync } from 'node:child_process';
import { isMain, readHookInput, block } from '../pipeline/lib/hookio.mjs';

// core.quotePath=false: a non-ASCII path (the example Brief has one) stays readable as specs/… (B-56).
const git = (args, cwd) => {
  const r = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

/** Split a shell line into tokens, honouring simple quotes. */
export function tokenize(segment) {
  const out = [];
  const re = /"((?:\\.|[^"\\])*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(segment))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

/** Each `git push` in a command, with the directory it runs in. */
export function findPushes(command, cwd) {
  const pushes = [];
  let dir = cwd;
  for (const segment of command.split(/&&|\|\||;|\||\n/)) {
    const t = tokenize(segment.trim());
    if (t[0] === 'cd' && t[1]) { dir = isAbsolute(t[1]) ? t[1] : resolve(dir, t[1]); continue; }
    if (t[0] !== 'git') continue;
    let i = 1;
    let gitDir = dir;
    while (i < t.length && t[i].startsWith('-')) {
      if (t[i] === '-C') { gitDir = isAbsolute(t[i + 1]) ? t[i + 1] : resolve(dir, t[i + 1]); i += 2; continue; }
      if (t[i] === '-c') { i += 2; continue; }
      i++;
    }
    if (t[i] !== 'push') continue;
    const args = t.slice(i + 1);
    const flags = args.filter((a) => a.startsWith('-'));
    const positional = args.filter((a) => !a.startsWith('-'));
    pushes.push({ dir: gitDir, flags, remote: positional[0] || null, refspecs: positional.slice(1) });
  }
  return pushes;
}

/** The local source refs a push sends to `main` (empty when it doesn't touch main). */
export function sourcesForMain(push, currentBranch) {
  if (push.flags.some((f) => f === '--all' || f === '--mirror')) return ['main'];
  if (push.flags.some((f) => f === '--delete' || f === '-d') && push.refspecs.some((r) => r.replace(/^refs\/heads\//, '') === 'main')) return [':delete'];
  if (push.refspecs.length === 0) return currentBranch === 'main' ? ['main'] : [];
  const out = [];
  for (const spec of push.refspecs) {
    const s = spec.replace(/^\+/, '');
    const [src, dst] = s.includes(':') ? s.split(':') : [s, s];
    const target = (dst === 'HEAD' ? currentBranch : dst).replace(/^refs\/heads\//, '');
    if (target === 'main') out.push(src === '' ? ':delete' : src === 'HEAD' ? 'HEAD' : src);
  }
  return out;
}

/** Files changed by the commits a push would send, or null when they can't be told. */
export function outgoingFiles(dir, remote, src) {
  const remoteRef = `refs/remotes/${remote || 'origin'}/main`;
  if (git(['rev-parse', '--verify', '--quiet', remoteRef], dir) === null) return null;
  if (git(['rev-parse', '--verify', '--quiet', src], dir) === null) return null;
  const out = git(['log', '--name-only', '--format=', `${remoteRef}..${src}`], dir);
  return out === null ? null : [...new Set(out.split('\n').filter(Boolean))];
}

export const allowedOnMain = (file) => file.startsWith('specs/') && !file.startsWith('specs/.render/');

export function checkCommand(command, cwd) {
  for (const push of findPushes(command, cwd)) {
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], push.dir);
    for (const src of sourcesForMain(push, branch)) {
      if (src === ':delete') return 'guard-push: this command would delete main. Leave main in place.';
      const files = outgoingFiles(push.dir, push.remote, src);
      if (files === null) return 'guard-push: this push goes to main, and its outgoing commits can\'t be checked. Run `git fetch origin` first, then push again.';
      const code = files.filter((f) => !allowedOnMain(f));
      if (code.length) {
        return `guard-push: this push to main carries files outside specs/ (${code.slice(0, 5).join(', ')}${code.length > 5 ? ', …' : ''}). ` +
          'Only documents under specs/ go straight to main. Code reaches main through a Ticket PR that a human merges.';
      }
    }
  }
  return null;
}

async function main() {
  const input = await readHookInput();
  if (input.tool_name !== 'Bash') return;
  const reason = checkCommand(input.tool_input?.command || '', input.cwd || process.cwd());
  if (reason) block(reason);
}

if (isMain(import.meta.url)) await main();
