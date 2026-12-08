import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';

import { bashWriteOp, approvalChanged } from '../../hooks/guard-approvals.mjs';
import { findPushes, sourcesForMain, checkCommand } from '../../hooks/guard-push.mjs';
import { stageBlocked, allowedAnyway } from '../../hooks/guard-stage.mjs';
import { insideWorktrees, insideTemp, killsProcesses } from '../../hooks/path-guard.mjs';
import { reportProblems, declaresUntypedWip, worktreeProblems, reviewerRecordProblems, agentOf } from '../../hooks/report-check.mjs';
import { owningCheckout } from '../../hooks/format.mjs';
import { textAfterEdit } from '../lib/hookio.mjs';

const HOOKS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'hooks');
const SETTINGS = join(HOOKS, '..', 'settings.json');

function runHook(name, input, { args = [], env = {} } = {}) {
  const r = spawnSync(process.execPath, [join(HOOKS, name), ...args], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, ...env } });
  return { code: r.status, stderr: r.stderr };
}

function tempDir() {
  return realpathSync(mkdtempSync(join(tmpdir(), 'hooks-')));
}

const sh = (cmd, cwd) => {
  const r = spawnSync('sh', ['-c', cmd], { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${cmd}: ${r.stderr}`);
  return r.stdout.trim();
};

const GIT_ID = 'git -c user.email=t@t -c user.name=t';

/** A clone of a bare remote with one commit on main, fetched. */
function repoWithRemote() {
  const dir = tempDir();
  sh(`git init -q --bare -b main remote.git && git init -q -b main work`, dir);
  const work = join(dir, 'work');
  sh(`git remote add origin ../remote.git && mkdir specs && echo a > specs/spec.md && git add . && ${GIT_ID} commit -qm init && git push -q -u origin main`, work);
  return { dir, work };
}

const SPEC = (approved, open = '') => `---
spec: demo
version: 0.2
status: in-review
brief:
  - path: specs/brief.pdf
    sha256: ${'a'.repeat(64)}
approval:
  approved_by: ${approved ? 'me' : ''}
  approved_at:
  approved_version: ${approved}
open_questions: 0
---

## 7. Open questions

${open}
`;

const PLAN = (approved, specVersion = '0.2') => `---
plan: demo
version: 2
status: in-review
spec_version: ${specVersion}
approval:
  approved_by:
  approved_at:
  approved_version: ${approved}
---
`;

// ---------- the wiring ----------

test('R-HOOK-01, R-HOOK-03: settings.json wires status injection (pipeline-status --hook, 20 s), guard-approvals, guard-push and format, and nothing else', () => {
  const s = JSON.parse(readFileSync(SETTINGS, 'utf8'));
  const cmds = Object.values(s.hooks).flat().flatMap((h) => h.hooks.map((x) => x.command));
  assert.equal(cmds.length, 4);
  assert.ok(cmds[0].includes('pipeline-status.mjs" --hook'));
  assert.equal(s.hooks.SessionStart[0].hooks[0].timeout, 20);
  assert.deepEqual(Object.keys(s.hooks).sort(), ['PostToolUse', 'PreToolUse', 'SessionStart']);
  assert.ok(cmds.some((c) => c.includes('guard-approvals.mjs')) && cmds.some((c) => c.includes('guard-push.mjs')) && cmds.some((c) => c.includes('format.mjs')));
});

test('R-HOOK-02: a blocking hook exits 2 with a reason; an allowed call exits 0 silently', () => {
  const blocked = runHook('guard-approvals.mjs', { tool_name: 'Bash', tool_input: { command: 'echo x >> specs/spec.md' } });
  assert.equal(blocked.code, 2);
  assert.match(blocked.stderr, /^guard-approvals: .*Edit tool/);
  const allowed = runHook('guard-approvals.mjs', { tool_name: 'Bash', tool_input: { command: 'git add specs/spec.md' } });
  assert.deepEqual([allowed.code, allowed.stderr], [0, '']);
  assert.equal(runHook('path-guard.mjs', {}).code, 0, 'empty input is allowed');
});

// ---------- guard-approvals ----------

test('R-HOOK-04: an edit that changes the approval block is blocked; other edits pass', () => {
  const dir = tempDir();
  try {
    const file = join(dir, 'specs', 'spec.md');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, SPEC(''));
    const edit = (old_string, new_string) => runHook('guard-approvals.mjs', { tool_name: 'Edit', cwd: dir, tool_input: { file_path: file, old_string, new_string } });
    assert.equal(edit('  approved_version: \n', '  approved_version: 0.2\n').code, 2);
    assert.equal(edit('## 7. Open questions', '## 7. Open questions (edited)').code, 0);
    const write = runHook('guard-approvals.mjs', { tool_name: 'Write', cwd: dir, tool_input: { file_path: file, content: SPEC('0.2') } });
    assert.equal(write.code, 2);
    const other = runHook('guard-approvals.mjs', { tool_name: 'Write', cwd: dir, tool_input: { file_path: join(dir, 'specs', 'notes.md'), content: SPEC('0.2') } });
    assert.equal(other.code, 0, 'only spec.md and plan.md are guarded');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('R-HOOK-04: Bash commands naming spec.md or plan.md with a write are blocked', () => {
  for (const c of ['echo x > specs/spec.md', 'cat a >> specs/plan.md', 'echo x | tee specs/spec.md', "sed -i '' s/a/b/ specs/spec.md",
    'mv /tmp/x specs/plan.md', 'cp /tmp/x specs/spec.md', 'git checkout -- specs/spec.md', 'git restore specs/plan.md']) {
    assert.ok(bashWriteOp(c), c);
  }
  for (const c of ['cat specs/spec.md', 'git add specs/spec.md && git commit -m "docs(spec): v0.2"', 'grep Q- specs/spec.md 2>&1', 'cat specs/spec.md > /dev/null', 'echo x > other.md']) {
    assert.equal(bashWriteOp(c), null, c);
  }
});

test('R-HOOK-04: text in quotes and heredoc bodies is not read as a redirect or a command (B-55)', () => {
  const pass = [
    'git add specs/spec.md && git commit -m "docs(spec): v0.2\n\nCo-Authored-By: Claude <noreply@anthropic.com>"',
    "node -e 'const f = (x) => x; console.log(f(1))' specs/spec.md",
    "cat <<'EOF' > /tmp/msg.txt\nwrite > specs/spec.md\nEOF\ngrep -n approved specs/spec.md",
    'grep -c "x > specs/plan.md" notes.txt',
    'cat specs/plan.md 2>&1 | head',
  ];
  for (const c of pass) assert.equal(bashWriteOp(c), null, c);
  const block = [
    'echo "ok" > specs/spec.md',
    "cat <<'EOF' > specs/plan.md\nx\nEOF",
    'true && sed -i.bak s/a/b/ specs/spec.md',
    'echo x >specs/plan.md',
  ];
  for (const c of block) assert.ok(bashWriteOp(c), c);
});

test('R-HOOK-04: the edit simulation applies Edit, MultiEdit and Write', () => {
  assert.equal(textAfterEdit('Edit', { old_string: 'a', new_string: 'b' }, 'aaa'), 'baa');
  assert.equal(textAfterEdit('Edit', { old_string: 'a', new_string: 'b', replace_all: true }, 'aaa'), 'bbb');
  assert.equal(textAfterEdit('MultiEdit', { edits: [{ old_string: 'a', new_string: 'b' }, { old_string: 'b', new_string: 'c' }] }, 'a'), 'c');
  assert.equal(textAfterEdit('Write', { content: 'z' }, 'a'), 'z');
  assert.equal(approvalChanged(SPEC(''), SPEC('')), false);
});

// ---------- guard-push ----------

test('R-HOOK-05: pushes are found with their directory and target', () => {
  const p = findPushes('cd /repo && git -C sub push origin HEAD:main; git status', '/start');
  assert.deepEqual(p, [{ dir: '/repo/sub', flags: [], remote: 'origin', refspecs: ['HEAD:main'] }]);
  assert.deepEqual(sourcesForMain({ flags: [], refspecs: [] }, 'main'), ['main']);
  assert.deepEqual(sourcesForMain({ flags: [], refspecs: [] }, 'ticket/T-02-x'), []);
  assert.deepEqual(sourcesForMain({ flags: ['-u'], refspecs: ['ticket/T-02-x'] }, 'main'), []);
  assert.deepEqual(sourcesForMain({ flags: [], refspecs: ['+feature:refs/heads/main'] }, 'x'), ['feature']);
  assert.deepEqual(sourcesForMain({ flags: ['--delete'], refspecs: ['main'] }, 'x'), [':delete']);
});

test('R-HOOK-05: a push to main carrying only specs/ documents passes; code is blocked', () => {
  const { dir, work } = repoWithRemote();
  try {
    sh(`echo b >> specs/spec.md && echo c > specs/brief.pdf && git add . && ${GIT_ID} commit -qm docs`, work);
    assert.equal(checkCommand('git push', work), null);
    assert.equal(checkCommand('git push origin main', work), null);
    sh(`mkdir -p specs/.render && echo t > specs/.render/t.png && git add -f . && ${GIT_ID} commit -qm render`, work);
    assert.match(checkCommand('git push', work), /outside specs\/ \(specs\/\.render\/t\.png\)/);
    sh(`git reset -q --hard HEAD~1 && echo code > app.ts && git add . && ${GIT_ID} commit -qm code`, work);
    assert.match(checkCommand(`cd ${work} && git push origin HEAD:main`, dir), /outside specs\/ \(app\.ts\)/);
    sh('git checkout -q -b ticket/T-02-x', work);
    assert.equal(checkCommand('git push -u origin ticket/T-02-x', work), null, 'Ticket branches are free');
    assert.match(checkCommand('git push origin --delete main', work), /delete main/);
    const hook = runHook('guard-push.mjs', { tool_name: 'Bash', cwd: work, tool_input: { command: 'git push origin HEAD:main' } });
    assert.equal(hook.code, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('R-HOOK-05: a Brief with a non-ASCII name stays under specs/ (core.quotePath=false, B-56)', () => {
  const { dir, work } = repoWithRemote();
  try {
    sh(`echo b > "specs/Brief – Dashboard é.pdf" && git add . && ${GIT_ID} commit -qm brief`, work);
    assert.equal(checkCommand('git push origin main', work), null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('R-HOOK-05: a push to main that cannot be checked is blocked until fetched', () => {
  const dir = tempDir();
  try {
    sh(`git init -q -b main w && cd w && echo a > a && git add . && ${GIT_ID} commit -qm a`, dir);
    assert.match(checkCommand('git push origin main', join(dir, 'w')), /git fetch origin/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------- format ----------

test('R-HOOK-06: format skips specs/, skips a checkout without the formatter, and runs the owning checkout\'s formatter', () => {
  const dir = tempDir();
  try {
    sh('git init -q -b main . && mkdir -p specs src node_modules/.bin', dir);
    writeFileSync(join(dir, 'node_modules/.bin/prettier'), '#!/bin/sh\necho "$@" > "$(pwd)/formatted.log"\n');
    chmodSync(join(dir, 'node_modules/.bin/prettier'), 0o755);
    writeFileSync(join(dir, 'src', 'a.ts'), 'x');
    writeFileSync(join(dir, 'specs', 'spec.md'), 'x');
    const run = (file) => runHook('format.mjs', { tool_name: 'Edit', cwd: dir, tool_input: { file_path: file } }, { env: { CLAUDE_PROJECT_DIR: dir } });
    assert.deepEqual([run(join(dir, 'specs', 'spec.md')).code, (() => { try { return readFileSync(join(dir, 'formatted.log'), 'utf8'); } catch { return null; } })()], [0, null]);
    const r = run(join(dir, 'src', 'a.ts'));
    assert.deepEqual([r.code, r.stderr], [0, '']);
    assert.equal(readFileSync(join(dir, 'formatted.log'), 'utf8').trim(), '--write --ignore-unknown src/a.ts');
    const wt = join(dir, '.claude', 'worktrees', 'T-02');
    mkdirSync(join(wt, 'src'), { recursive: true });
    writeFileSync(join(wt, '.git'), 'gitdir: elsewhere\n');
    writeFileSync(join(wt, 'src', 'b.ts'), 'x');
    assert.equal(owningCheckout(join(wt, 'src', 'b.ts')), wt);
    assert.equal(run(join(wt, 'src', 'b.ts')).code, 0, 'no formatter in that worktree yet: nothing happens');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------- guard-stage ----------

test('R-HOOK-07: /plan acts only once the Spec is approved with no open question (counted from the body)', () => {
  assert.match(stageBlocked('plan', SPEC(''), null), /Spec is not approved/);
  assert.match(stageBlocked('plan', SPEC('0.2', '### Q-01: Font · `open`\n'), null), /Spec is not approved/);
  assert.equal(stageBlocked('plan', SPEC('0.2'), null), null);
});

test('R-HOOK-07: /build acts only once the Plan is approved and current', () => {
  assert.match(stageBlocked('build', SPEC('0.2'), PLAN('')), /Plan is not approved and current/);
  assert.match(stageBlocked('build', SPEC('0.2'), PLAN('2', '0.1')), /went stale/);
  assert.equal(stageBlocked('build', SPEC('0.2'), PLAN('2')), null);
});

test('R-HOOK-07: only pipeline-status runs before the Gate, and the hook blocks the rest', () => {
  assert.equal(allowedAnyway('Bash', { command: 'node .claude/pipeline/pipeline-status.mjs --json' }), true);
  assert.equal(allowedAnyway('Bash', { command: 'node .claude/pipeline/pipeline-status.mjs --json && rm -rf x' }), false);
  const dir = tempDir();
  try {
    mkdirSync(join(dir, 'specs'));
    writeFileSync(join(dir, 'specs', 'spec.md'), SPEC('0.2'));
    writeFileSync(join(dir, 'specs', 'plan.md'), PLAN('2', '0.1'));
    const env = { CLAUDE_PROJECT_DIR: dir };
    const agent = runHook('guard-stage.mjs', { tool_name: 'Agent', tool_input: {} }, { args: ['build'], env });
    assert.equal(agent.code, 2);
    assert.match(agent.stderr, /do not retry/);
    assert.equal(runHook('guard-stage.mjs', { tool_name: 'Read', tool_input: {} }, { args: ['build'], env }).code, 0);
    assert.equal(runHook('guard-stage.mjs', { tool_name: 'Write', tool_input: {} }, { args: ['plan'], env }).code, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------- path guard ----------

test('R-HOOK-08: agents edit only under .claude/worktrees/', () => {
  assert.equal(insideWorktrees('/p/.claude/worktrees/T-02/src/a.ts', '/p'), true);
  assert.equal(insideWorktrees('/p/src/a.ts', '/p'), false);
  assert.equal(insideWorktrees('/p/.claude/worktrees-evil/a.ts', '/p'), false);
  const r = runHook('path-guard.mjs', { tool_name: 'Write', cwd: '/p', tool_input: { file_path: '/p/src/a.ts' } }, { env: { CLAUDE_PROJECT_DIR: '/p' } });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /outside the Ticket worktrees/);
  const ok = runHook('path-guard.mjs', { tool_name: 'Edit', cwd: '/p/.claude/worktrees/T-02', tool_input: { file_path: 'src/a.ts' } }, { env: { CLAUDE_PROJECT_DIR: '/p' } });
  assert.equal(ok.code, 0, 'a relative path resolves against the cwd');
});

test('R-HOOK-08, R-AGENT-03: the path guard also blocks the two ready commands on Bash, for every agent (A-15 fallback), and lets other Bash through', () => {
  const env = { CLAUDE_PROJECT_DIR: '/p' };
  for (const command of ['cd /p/.claude/worktrees/T-02 && gh pr ready 11', 'node .claude/pipeline/ticket-mark.mjs ready T-02']) {
    const r = runHook('path-guard.mjs', { tool_name: 'Bash', cwd: '/p', tool_input: { command } }, { env });
    assert.equal(r.code, 2, command);
    assert.match(r.stderr, /agent guard: marking a PR ready is \/build's step/);
  }
  const ok = runHook('path-guard.mjs', { tool_name: 'Bash', cwd: '/p', tool_input: { command: 'cd /p && echo hi > /p/notes.txt' } }, { env });
  assert.equal(ok.code, 0, 'Bash writes are left to the git hooks');
});

test('R-HOOK-08: builders may also edit under the system temporary folder (B-63)', () => {
  const roots = ['/private/tmp/', '/var/folders/ab/T/'];
  assert.equal(insideTemp('/private/tmp/claude-501/s/1/scratchpad/notes.md', roots), true);
  assert.equal(insideTemp('/var/folders/ab/T/x.txt', roots), true);
  assert.equal(insideTemp('/private/tmpevil/x', roots), false);
  assert.equal(insideTemp('/p/src/a.ts', roots), false);
  const tmp = tempDir();
  try {
    const r = runHook('path-guard.mjs', { tool_name: 'Write', cwd: '/p', tool_input: { file_path: join(tmp, 'scratch.md') } }, { env: { CLAUDE_PROJECT_DIR: '/p' } });
    assert.equal(r.code, 0, r.stderr);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('R-HOOK-08, R-AGENT-14: the agent guard refuses pkill, killall and kill anywhere in a command (B-64)', () => {
  for (const c of ['pkill -f "ng serve"', 'cd /p && killall node', 'lsof -ti :4201 | xargs kill -9', 'kill 1234', 'true; /usr/bin/pkill node', 'sudo kill -TERM 9']) {
    assert.ok(killsProcesses(c), c);
  }
  for (const c of ['node .claude/pipeline/ticket-worktree.mjs --stop-servers T-02', 'echo "kill it"', 'grep -n killall notes.md', 'git commit -m "skill: kill switch"']) {
    assert.equal(killsProcesses(c), null, c);
  }
  const r = runHook('path-guard.mjs', { tool_name: 'Bash', cwd: '/p', tool_input: { command: 'pkill -f ng' } }, { env: { CLAUDE_PROJECT_DIR: '/p' } });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /--stop-servers/);
});

// ---------- report check ----------

const DONE = 'All done.\n\nTicket: T-02 · PR: #11 · Result: done\nImplements: AC-DASH-02';

test('R-HOOK-09: the report block is required, with a valid Blocked on kind', () => {
  assert.equal(reportProblems('implementer', 'I finished.').problems.length, 1);
  assert.deepEqual(reportProblems('implementer', DONE).problems, []);
  assert.match(reportProblems('implementer', 'Ticket: T-02 · PR: #11 · Result: blocked\nImplements: AC-DASH-02\nBlocked on: oops: x').problems[0], /kind one of spec, plan/);
  assert.deepEqual(reportProblems('reviewer', 'Ticket: T-02 · PR: #11 · Verdict: pass\nReview: https://x/c/1').problems, []);
  assert.match(reportProblems('reviewer', 'Ticket: T-02 · PR: #11 · Verdict: pass').problems[0], /Review:/);
  assert.equal(declaresUntypedWip(reportProblems('implementer', 'Ticket: T-02 · PR: #11 · Result: blocked\nImplements: x\nBlocked on: stuck: WIP doesn\'t type-check').report), true);
});

test('R-HOOK-09, R-AGENT-14: a builder may not finish with uncommitted or unpushed work, or a server still listening', async () => {
  const { dir, work } = repoWithRemote();
  try {
    const root = join(dir, 'proj');
    const wt = join(root, '.claude', 'worktrees', 'T-02');
    mkdirSync(dirname(wt), { recursive: true });
    sh(`git clone -q ../../../remote.git T-02`, dirname(wt));
    const report = reportProblems('implementer', DONE).report;
    assert.deepEqual(await worktreeProblems(root, report), []);
    writeFileSync(join(wt, 'x.ts'), 'x');
    assert.match((await worktreeProblems(root, report))[0], /uncommitted changes/);
    sh(`git add . && ${GIT_ID} commit -qm x`, wt);
    assert.match((await worktreeProblems(root, report))[0], /1 commit\(s\) are not pushed/);
    sh('git push -q', wt);
    const server = createServer().listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
    const port = server.address().port;
    writeFileSync(join(wt, '.env.ports'), `PORT=${port}\nAPI_PORT=1\n`);
    sh('echo .env.ports > .git/info/exclude', wt);
    const busy = await worktreeProblems(root, report);
    server.close();
    assert.deepEqual(busy, [`Something still listens on port ${port}. Stop every server you started before reporting.`]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('R-HOOK-09, R-BUILD-21: a done report may carry a Needs from you line; a blocked one may not', () => {
  const r = reportProblems('implementer', `${DONE}\nNeeds from you: create the Render service before merging, and comment its URL on the Issue`);
  assert.deepEqual(r.problems, []);
  assert.match(r.report.needsFromYou, /^create the Render service/);
  assert.equal(reportProblems('implementer', DONE).report.needsFromYou, undefined);
  const blocked = 'Ticket: T-02 · PR: #11 · Result: blocked\nImplements: AC-DASH-02\nBlocked on: env: no RENDER_API_KEY\nNeeds from you: a key';
  assert.match(reportProblems('implementer', blocked).problems.join(' '), /only in a done report/);
});

test('R-HOOK-09: the reviewer may not finish until its round is recorded', () => {
  const report = reportProblems('reviewer', 'Ticket: T-02 · PR: #11 · Verdict: changes\nReview: https://github.com/o/r/pull/11#issuecomment-2').report;
  const fake = (comments, description) => (args) => args[0] === 'pr'
    ? { headRefOid: 'abc', url: 'https://github.com/o/r/pull/11', comments }
    : { statuses: description ? [{ context: 'pipeline/reviewer', description }] : [] };
  const comment = { body: '<!-- pipeline-review: T-02 round 2 -->\nchanges', url: 'https://github.com/o/r/pull/11#issuecomment-2' };
  assert.deepEqual(reviewerRecordProblems(report, fake([comment], 'T-02 round 2 entry abcdefabcdef')), []);
  assert.match(reviewerRecordProblems(report, fake([], 'T-02 round 2 entry abcdefabcdef'))[0], /comment is missing/);
  assert.match(reviewerRecordProblems(report, fake([comment], null))[0], /isn't set on the PR's head commit/);
  assert.match(reviewerRecordProblems(report, fake([comment], 'T-02 round 1 entry abcdefabcdef'))[0], /round 1, but the latest review comment is round 2/);
});

test('R-HOOK-09: a second block in a row lets the agent go', () => {
  assert.equal(runHook('report-check.mjs', { stop_hook_active: true, last_assistant_message: 'no report' }, { args: ['implementer'] }).code, 0);
  assert.equal(runHook('report-check.mjs', { stop_hook_active: false, last_assistant_message: 'no report' }, { args: ['implementer'] }).code, 2);
});

test('R-HOOK-09: the report check takes the agent from its argument, else from the input\'s agent_type (B-12), and ignores other agents', () => {
  assert.equal(agentOf(['node', 'report-check.mjs', 'reviewer'], { agent_type: 'implementer' }), 'reviewer');
  assert.equal(agentOf(['node', 'report-check.mjs'], { agent_type: 'implementer' }), 'implementer');
  assert.equal(agentOf(['node', 'report-check.mjs', '--skills', 'a,b'], { agent_type: 'scaffolder' }), 'scaffolder');
  assert.equal(agentOf(['node', 'report-check.mjs'], { agent_type: 'Explore' }), null);
  const r = runHook('report-check.mjs', { hook_event_name: 'SubagentStop', agent_type: 'general-purpose', last_assistant_message: 'no block here' });
  assert.equal(r.code, 0, 'an agent outside the Pipeline is never blocked');
  const b = runHook('report-check.mjs', { hook_event_name: 'SubagentStop', agent_type: 'reviewer', last_assistant_message: 'no block here' });
  assert.equal(b.code, 2);
  assert.match(b.stderr, /Verdict: pass \| changes/);
});

test('R-HOOK-10: with --skills, the report must start with the matching Skills line', () => {
  const opts = { skills: ['tdd', 'angular-developer'] };
  assert.match(reportProblems('implementer', DONE, opts).problems[0], /Skills: angular-developer, tdd/);
  assert.deepEqual(reportProblems('implementer', 'Skills: tdd, angular-developer\n' + DONE, opts).problems, []);
});

test('R-AGENT-12: a blocked builder commits and pushes its WIP, unless it says the WIP doesn\'t type-check', async () => {
  const { dir } = repoWithRemote();
  try {
    const root = join(dir, 'proj');
    const wt = join(root, '.claude', 'worktrees', 'T-02');
    mkdirSync(dirname(wt), { recursive: true });
    sh(`git clone -q ../../../remote.git T-02`, dirname(wt));
    writeFileSync(join(wt, 'wip.ts'), 'half');
    const blocked = (line) => reportProblems('implementer', `Ticket: T-02 · PR: #11 · Result: blocked\nImplements: AC-DASH-02\nBlocked on: ${line}`).report;
    assert.match((await worktreeProblems(root, blocked('stuck: the date test stays red')))[0], /Commit them as "wip: <what>"/);
    assert.deepEqual(await worktreeProblems(root, blocked("stuck: the WIP doesn't type-check, left uncommitted")), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
