import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, realpathSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';

import { slugify, branchName, ensureWorktree, pruneWorktrees, worktreePath } from '../lib/worktree.mjs';
import { ticketPorts, listening } from '../lib/ports.mjs';
import { markHalt, markAdopt, markStopped, markReview, markReady, markRework, markPersonAction, reviewRounds, fillReviewerSection, reviewComments, REVIEW_LIMIT } from '../lib/mark.mjs';
import { syncActions, applySync, renderIssue, parseIssueRender, changedFields } from '../lib/sync.mjs';
import { acTrace } from '../lib/actrace.mjs';
import { parsePlan } from '../lib/plan.mjs';
import { parseSpec } from '../lib/spec.mjs';
import { testNameIndex } from '../lib/local.mjs';
import { computeState } from '../lib/state.mjs';
import { pipelineHalt, pipelineReview, pipelineRework, pipelineStopped, personAction, planSync, planTicket, reviewerStatus, writerLine } from '../lib/markers.mjs';
import { NOW, minutesAgo, BRIEF, makeSpec, makePlan, hashes, issue, pr, green } from './helpers.mjs';

const PIPELINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = { owner: 'o', name: 'r' };

const tempDir = () => realpathSync(mkdtempSync(join(tmpdir(), 'scripts-')));
const sh = (cmd, cwd) => {
  const r = spawnSync('sh', ['-c', cmd], { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${cmd}: ${r.stderr}`);
  return r.stdout.trim();
};
const GIT = 'git -c user.email=t@t -c user.name=t';

/** A main checkout with a bare `origin`, the Plan committed and pushed. */
function project({ planText = makePlan(), specText = makeSpec(), files = {} } = {}) {
  const dir = tempDir();
  sh('git init -q --bare -b main remote.git && git init -q -b main work', dir);
  const root = join(dir, 'work');
  mkdirSync(join(root, 'specs'));
  writeFileSync(join(root, 'specs', 'plan.md'), planText);
  writeFileSync(join(root, 'specs', 'spec.md'), specText);
  writeFileSync(join(root, '.gitignore'), '.claude/worktrees/\n.env\n.env.ports\nnode_modules/\n');
  for (const [f, text] of Object.entries(files)) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); }
  sh(`git remote add origin ${join(dir, 'remote.git')} && git add . && ${GIT} commit -qm init && git push -q -u origin main`, root);
  return { dir, root, remote: join(dir, 'remote.git') };
}

/** A gh stand-in: records each call and answers like gh does. */
function fakeGh() {
  const calls = [];
  let nextIssue = 1;
  let nextComment = 100;
  const run = (args, opts = {}) => {
    calls.push({ args, input: opts.input });
    const [a, b] = args;
    if (a === 'label' && b === 'list') return { ok: true, stdout: '[]' };
    if (a === 'issue' && b === 'create') return { ok: true, stdout: `https://github.com/o/r/issues/${nextIssue++}\n` };
    if (b === 'comment') return { ok: true, stdout: `https://github.com/o/r/${a === 'pr' ? 'pull' : 'issues'}/${args[2]}#issuecomment-${nextComment++}\n` };
    return { ok: true, stdout: '' };
  };
  return { run, calls, find: (...prefix) => calls.filter((c) => prefix.every((p, i) => c.args[i] === p)) };
}

const ghState = (issues = [], prs = []) => ({ ok: true, issues, prs });
const comment = (body, at, url = `https://github.com/o/r/pull/11#issuecomment-${Date.parse(at)}`) => ({ body, createdAt: at, url });

// ---------- ticket-worktree ----------

test('R-GIT-02: branch names are ticket/T-NN-<slug>, kebab-case and at most 40 characters', () => {
  assert.equal(branchName('T-03', 'check policy number uniqueness'), 'ticket/T-03-check-policy-number-uniqueness');
  assert.equal(slugify('Show the Account header & metrics, with a very long tail of words'), 'show-the-account-header-metrics-with-a');
  assert.ok(slugify('x'.repeat(60)).length <= 40);
  assert.equal(slugify('Café déjà vu'), 'cafe-deja-vu');
});

test('R-PAR-01: a worktree runs on 4200 + NN and 3200 + NN, never the defaults 4200 and 3001', () => {
  assert.deepEqual(ticketPorts('T-07'), { app: 4207, api: 3207 });
  for (const t of ['T-01', 'T-99', 'T-100']) {
    const p = ticketPorts(t);
    assert.ok(p.app !== 4200 && p.api !== 3001);
  }
});

test('R-GIT-01, R-GIT-08: a new Ticket branch starts from a freshly fetched origin/main, at .claude/worktrees/T-NN/', async () => {
  const { dir, root, remote } = project();
  sh(`git clone -q ${remote} other && cd other && echo b > b.txt && git add . && ${GIT} commit -qm moved && git push -q`, dir);
  const remoteMain = sh('git rev-parse main', remote);
  assert.notEqual(sh('git rev-parse origin/main', root), remoteMain, 'the main checkout has not fetched yet');
  const r = await ensureWorktree(root, 'T-41', 'add forty one');
  assert.equal(r.path, worktreePath(root, 'T-41'));
  assert.equal(r.branch, 'ticket/T-41-add-forty-one');
  assert.equal(r.created, true);
  assert.equal(sh('git rev-parse HEAD', r.path), remoteMain);
  assert.equal(spawnSync('git', ['rev-parse', '@{upstream}'], { cwd: r.path }).status === 0, false, 'no upstream until the first push');
  assert.equal(sh('git branch --show-current', root), 'main', 'the main checkout stays on main');
});

test('R-GIT-02: an existing branch is checked out under its fixed name, even after a title change', async () => {
  const { root } = project();
  const first = await ensureWorktree(root, 'T-42', 'old title');
  sh(`${GIT} commit -q --allow-empty -m start && git push -q -u origin HEAD`, first.path);
  sh(`git worktree remove ${first.path} && git branch -D ${first.branch}`, root);
  const again = await ensureWorktree(root, 'T-42', 'a new title');
  assert.equal(again.branch, 'ticket/T-42-old-title');
  assert.equal(again.created, false);
  assert.equal(sh('git rev-parse --abbrev-ref @{upstream}', again.path), 'origin/ticket/T-42-old-title');
  const reused = await ensureWorktree(root, 'T-42', 'a new title');
  assert.equal(reused.path, again.path, 'a live worktree is reused');
});

test('R-PAR-02: .env is copied first, then the ports go to their own .env.ports', async () => {
  const { root } = project();
  writeFileSync(join(root, '.env'), 'API_KEY=x\nPORT=9999\n');
  const r = await ensureWorktree(root, 'T-43', 'ports');
  assert.equal(readFileSync(join(r.path, '.env'), 'utf8'), 'API_KEY=x\nPORT=9999\n');
  assert.equal(readFileSync(join(r.path, '.env.ports'), 'utf8'), 'PORT=4243\nAPI_PORT=3243\n');
  writeFileSync(join(root, '.env'), 'API_KEY=y\n');
  await ensureWorktree(root, 'T-43', 'ports');
  assert.equal(readFileSync(join(r.path, '.env.ports'), 'utf8'), 'PORT=4243\nAPI_PORT=3243\n', 'copying .env never overwrites .env.ports');
});

test('R-PAR-03: a busy port fails as env and names the process holding it', async () => {
  const { root } = project();
  const server = createServer().listen(4297, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  try {
    await assert.rejects(ensureWorktree(root, 'T-97', 'busy'), (e) => e.kind === 'env' && /port 4297/.test(e.message) && new RegExp(`pid ${process.pid}`).test(e.message));
    assert.equal(existsSync(worktreePath(root, 'T-97')), false, 'nothing is created on a clash');
  } finally { server.close(); }
});

test('R-PAR-08: npm ci runs with the shared-cache flags and retries once; a second failure is env', async () => {
  const { dir, root } = project({ files: { 'package-lock.json': '{}' } });
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const log = join(dir, 'npm.log');
  writeFileSync(join(bin, 'npm'), `#!/bin/sh\necho "$@" >> ${log}\nn=$(wc -l < ${log})\n[ "$FAIL_ALWAYS" = 1 ] && exit 1\n[ "$n" -ge 2 ] && exit 0\nexit 1\n`);
  chmodSync(join(bin, 'npm'), 0o755);
  const path = process.env.PATH;
  process.env.PATH = `${bin}:${path}`;
  try {
    const r = await ensureWorktree(root, 'T-44', 'install');
    assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), ['ci --prefer-offline --no-audit --no-fund', 'ci --prefer-offline --no-audit --no-fund']);
    assert.ok(r.notes.some((n) => /retried/.test(n)));
    process.env.FAIL_ALWAYS = '1';
    await assert.rejects(ensureWorktree(root, 'T-45', 'install fails'), (e) => e.kind === 'env' && /npm ci failed twice/.test(e.message));
  } finally {
    process.env.PATH = path;
    delete process.env.FAIL_ALWAYS;
  }
});

test('R-GIT-09, R-PAR-05: --prune removes worktrees of merged or closed PRs and their local branch, stopping their servers', async () => {
  const { root, remote } = project();
  const merged = await ensureWorktree(root, 'T-51', 'merged one');
  const closed = await ensureWorktree(root, 'T-52', 'closed one');
  const dirty = await ensureWorktree(root, 'T-53', 'dirty one');
  const open = await ensureWorktree(root, 'T-54', 'open one');
  sh(`${GIT} commit -q --allow-empty -m start && git push -q -u origin HEAD`, closed.path);
  writeFileSync(join(dirty.path, 'wip.txt'), 'x');
  const server = spawn(process.execPath, ['-e', `require('net').createServer().listen(${merged.ports.app}, '127.0.0.1')`], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await listening(merged.ports.app)); i++) await new Promise((r) => setTimeout(r, 50));
  const at = (t, state) => ({ ...pr(Number(t.slice(2)), t, { state }), headRefName: `ticket/${t}-x` });
  const state = ghState([], [at('T-51', 'MERGED'), at('T-52', 'CLOSED'), at('T-53', 'CLOSED'), at('T-54', 'OPEN')]);
  const results = await pruneWorktrees(root, state);
  const by = Object.fromEntries(results.map((r) => [r.ticket, r]));
  assert.equal(by['T-51'].removed, true);
  assert.equal(by['T-52'].removed, true);
  assert.deepEqual([by['T-53'].removed, by['T-53'].reason], [false, 'uncommitted changes']);
  assert.deepEqual([by['T-54'].removed, by['T-54'].reason], [false, 'PR open']);
  assert.equal(existsSync(merged.path) || existsSync(closed.path), false);
  assert.equal(sh(`git branch --list ${merged.branch} ${closed.branch}`, root), '', 'local branches removed');
  assert.equal(sh(`git branch --list ${closed.branch}`, remote), closed.branch, 'the closed PR keeps its remote branch');
  assert.equal(await listening(merged.ports.app), false, 'the leftover server was stopped');
  server.kill();
});

// ---------- ticket-mark ----------

test('R-BUILD-12: halt adds the label, then one marker comment, on the open PR or else the Issue', () => {
  const g = fakeGh();
  const state = ghState([issue(3, 'T-03', 'a'.repeat(12))], [pr(11, 'T-02')]);
  const r = markHalt({ repo: REPO, state, ticket: 'T-02', kind: 'env', body: 'what happened', ghRun: g.run });
  assert.deepEqual(g.calls.map((c) => c.args.slice(0, 4)), [['pr', 'edit', '11', '--add-label'], ['pr', 'comment', '11', '--body-file']]);
  assert.deepEqual(pipelineHalt.parse(g.calls[1].input), { ticket: 'T-02', kind: 'env' });
  assert.match(r.url, /pull\/11#issuecomment/);
  markHalt({ repo: REPO, state, ticket: 'T-03', kind: 'spec', body: 'question', ghRun: g.run });
  assert.deepEqual(g.calls.at(-1).args.slice(0, 3), ['issue', 'comment', '3'], 'no PR: the halt goes on the Issue');
  assert.throws(() => markHalt({ repo: REPO, state, ticket: 'T-02', kind: 'oops', body: 'x', ghRun: g.run }), /unknown halt kind/);
});

test('R-BUILD-16: adopt refuses a draft active within 30 minutes, and marks a quiet one with pipeline-adopt', () => {
  const g = fakeGh();
  const live = ghState([], [pr(11, 'T-02', { headDate: minutesAgo(10) })]);
  assert.throws(() => markAdopt({ repo: REPO, state: live, ticket: 'T-02', now: NOW, ghRun: g.run }), /possibly live/);
  const quietPr = pr(11, 'T-02', { headDate: minutesAgo(45) });
  assert.throws(() => markAdopt({ repo: REPO, state: ghState([], [quietPr]), ticket: 'T-02', worktree: { latestChange: minutesAgo(5) }, now: NOW, ghRun: g.run }), /possibly live/, 'a recent file change in the worktree counts');
  const r = markAdopt({ repo: REPO, state: ghState([], [quietPr]), ticket: 'T-02', now: NOW, ghRun: g.run });
  assert.equal(r.pr, 11);
  assert.match(g.calls.at(-1).input, /^<!-- pipeline-adopt: T-02 -->/);
  assert.throws(() => markAdopt({ repo: REPO, state: ghState([], [pr(11, 'T-02', { isDraft: false, headDate: minutesAgo(90) })]), ticket: 'T-02', now: NOW, ghRun: g.run }), /not a draft/);
});

const REVIEW_BODY = '### Blocking\nNone\n\n### Nits\n- a name\n\n### Visual\n| Region | Verdict |\n|---|---|\n| D-X.a | match |\n';

test('R-REVIEW-03: review records one pipeline-review comment and the pipeline/reviewer status on the head', () => {
  const g = fakeGh();
  const head = pr(11, 'T-02');
  const r = markReview({ repo: REPO, state: ghState([], [head]), ticket: 'T-02', verdict: 'pass', body: REVIEW_BODY, entryHash: 'abcdefabcdef', worktreeHead: head.head.oid, ghRun: g.run });
  assert.deepEqual([r.round, r.verdict, r.review_limit], [1, 'pass', false]);
  const [c, s] = g.calls;
  assert.deepEqual(pipelineReview.parse(c.input), { ticket: 'T-02', round: 1 });
  assert.match(c.input, /\*\*Verdict: pass\*\*/);
  assert.equal(s.args[3], `repos/o/r/statuses/${head.head.oid}`);
  assert.ok(s.args.includes('state=success') && s.args.includes('context=pipeline/reviewer'));
  assert.ok(s.args.includes(`description=${reviewerStatus.format({ ticket: 'T-02', round: 1, hash: 'abcdefabcdef' })}`));
  assert.ok(s.args.includes(`target_url=${r.url}`), 'the status links the review comment');
  assert.throws(() => markReview({ repo: REPO, state: ghState([], [head]), ticket: 'T-02', verdict: 'pass', body: REVIEW_BODY, round: '2', entryHash: 'x', ghRun: g.run }), /isn't the next one/);
  assert.throws(() => markReview({ repo: REPO, state: ghState([], [head]), ticket: 'T-02', verdict: 'pass', body: 'LGTM', entryHash: 'x', ghRun: g.run }), /Blocking/);
  assert.throws(() => markReview({ repo: REPO, state: ghState([], [head]), ticket: 'T-02', verdict: 'pass', body: REVIEW_BODY, entryHash: 'x', worktreeHead: 'f'.repeat(40), ghRun: g.run }), /the PR moved/);
});

test('R-BUILD-11: rounds count since the latest halt or plan-sync; the third changes is the review limit, a fourth is refused', () => {
  const rev = (round, m) => comment(pipelineReview.format({ ticket: 'T-02', round }), minutesAgo(m));
  const old = [rev(1, 90), rev(2, 80), comment(pipelineHalt.format({ ticket: 'T-02', kind: 'stuck' }), minutesAgo(70))];
  assert.equal(reviewRounds([...old, rev(1, 60)], 'T-02').length, 1, 'a halt starts a new count');
  assert.equal(reviewRounds([rev(1, 60), comment(planSync.format({ ticket: 'T-02', planVersion: 4 }), minutesAgo(50))], 'T-02').length, 0, 'a changed entry starts a new count');
  const g = fakeGh();
  const two = pr(11, 'T-02', { comments: [rev(1, 30), rev(2, 20)] });
  const r = markReview({ repo: REPO, state: ghState([], [two]), ticket: 'T-02', verdict: 'changes', body: REVIEW_BODY, entryHash: 'abcdefabcdef', ghRun: g.run });
  assert.deepEqual([r.round, r.review_limit, r.rounds.length], [REVIEW_LIMIT, true, 3]);
  const three = pr(11, 'T-02', { comments: [rev(1, 30), rev(2, 20), rev(3, 10)] });
  assert.throws(() => markReview({ repo: REPO, state: ghState([], [three]), ticket: 'T-02', verdict: 'pass', body: REVIEW_BODY, entryHash: 'x', ghRun: g.run }), /review-limit/);
});

const passStatus = (hash, round = 2) => ({ name: 'pipeline/reviewer', state: 'success', description: reviewerStatus.format({ ticket: 'T-02', round, hash }), url: 'https://github.com/o/r/pull/11#issuecomment-7' });
const PR_BODY = '## 1. Ticket\nT-02 · Closes #2\n\n## 6. Reviewer\n<!-- filled in by ticket-mark ready -->\n\n## 7. How to try it\nnpm start\n';

test('R-REVIEW-04: a push after the review clears the pass on the head, so ready refuses', () => {
  const g = fakeGh();
  const pushed = pr(11, 'T-02', { contexts: green(), body: PR_BODY });
  assert.throws(() => markReady({ repo: REPO, state: ghState([], [pushed]), ticket: 'T-02', entryHash: 'abcdefabcdef', ghRun: g.run }), /a push since the review clears it/);
  assert.equal(g.calls.length, 0);
});

test('R-BUILD-07: ready needs green CI and a current reviewer pass on the head, then fills section 6 and runs gh pr ready', () => {
  const h = 'abcdefabcdef';
  const refused = (contexts, opts = {}) => assert.throws(() => markReady({ repo: REPO, state: ghState([], [pr(11, 'T-02', { contexts, body: PR_BODY, ...opts })]), ticket: 'T-02', entryHash: h, ghRun: fakeGh().run }));
  refused(green().filter((c) => c.name !== 'e2e').concat(passStatus(h)));
  refused(green().map((c) => (c.name === 'lint' ? { ...c, state: 'failure' } : c)).concat(passStatus(h)));
  refused(green([passStatus('000000000000')]));
  refused(green([{ ...passStatus(h), state: 'failure' }]));
  refused(green([passStatus(h)]), { mergeable: 'CONFLICTING' });
  const g = fakeGh();
  const r = markReady({ repo: REPO, state: ghState([], [pr(11, 'T-02', { contexts: green([passStatus(h)]), body: PR_BODY })]), ticket: 'T-02', entryHash: h, ghRun: g.run });
  assert.deepEqual(g.calls.map((c) => c.args.slice(0, 3)), [['pr', 'edit', '11'], ['pr', 'ready', '11']]);
  assert.match(g.calls[0].input, /## 6\. Reviewer\n\nPassed in round 2: https:\/\/github\.com\/o\/r\/pull\/11#issuecomment-7\n\n## 7\. How to try it/);
  assert.doesNotMatch(g.calls[0].input, /filled in by ticket-mark/);
  assert.equal(r.round, 2);
  assert.match(fillReviewerSection('no sections', 'Passed in round 1: u'), /## 6\. Reviewer\n\nPassed in round 1: u/);
});

// ---------- pipeline-sync ----------

const SYNC_SPEC = '0.2';
const renderFor = (planText, id, numbers = new Map([['T-01', 1], ['T-02', 2], ['T-03', 3]])) => {
  const plan = parsePlan(planText);
  return renderIssue(plan.tickets.find((t) => t.id === id), { planVersion: plan.version, specVersion: SYNC_SPEC, numbers });
};
const syncedIssue = (n, id, planText, opts = {}) => {
  const body = renderFor(planText, id);
  return { ...issue(n, id, planTicket.parse(body).hash, opts), body, title: `${id}: ${parsePlan(planText).tickets.find((t) => t.id === id).title}` };
};
const LINKS = { plan: 'https://github.com/o/r/blob/new/specs/plan.md', compare: (v) => `https://github.com/o/r/compare/v${v}...new` };

test('R-SYNC-01: nothing reaches GitHub unless the Plan is approved and current, and a synced Plan has nothing left to do', () => {
  const { root } = project({ planText: makePlan({ approved: '' }) });
  const r = spawnSync(process.execPath, [join(PIPELINE, 'pipeline-sync.mjs'), '--root', root], { encoding: 'utf8', env: { ...process.env, PATH: '/nonexistent' } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /nothing synced: the Plan is not approved and current/);
  const planText = makePlan();
  const state = ghState(['T-01', 'T-02', 'T-03'].map((t, i) => syncedIssue(i + 1, t, planText)));
  assert.deepEqual(syncActions({ plan: parsePlan(planText), state, planTime: NOW }), [], 'safe to re-run');
});

test('R-SYNC-02: one Issue per Ticket: title, label, the full render and native blocked-by links, blockers first', async () => {
  const planText = makePlan();
  const plan = parsePlan(planText);
  const actions = syncActions({ plan, state: ghState(), planTime: NOW });
  assert.deepEqual(actions.map((a) => [a.type, a.ticket]), [['create', 'T-01'], ['create', 'T-02'], ['create', 'T-03']]);
  const g = fakeGh();
  await applySync({ actions, plan, specVersion: SYNC_SPEC, state: ghState(), repo: REPO, ghRun: g.run, links: LINKS });
  assert.deepEqual(g.find('label', 'create').map((c) => c.args[2]), ['pipeline:ticket', 'pipeline:halted']);
  const creates = g.find('issue', 'create');
  assert.deepEqual(creates.map((c) => c.args[3]), ['T-01: scaffold the app', 'T-02: add two', 'T-03: add three']);
  assert.ok(creates.every((c) => c.args.includes('--label') && c.args.includes('pipeline:ticket')));
  assert.equal(creates[0].args.includes('--blocked-by'), false);
  assert.equal(creates[1].args[creates[1].args.indexOf('--blocked-by') + 1], '1');
  const body = creates[1].input;
  assert.deepEqual(planTicket.parse(body), { ticket: 'T-02', planVersion: '3', hash: hashes(planText).get('T-02') });
  assert.match(body, /Generated from `specs\/plan\.md` § T-02 at Plan v3, against Spec v0\.2\. Edits here are overwritten on the next sync\./);
  assert.match(body, /- \*\*Blocked by:\*\* T-01 \(#1\)/);
  assert.match(body, /## Done when\n\n- it works/);
});

test('R-SYNC-03, R-SYNC-05: a changed entry overwrites the Issue, comments on it and the open PR naming the fields, and sends a ready PR back to draft', async () => {
  const before = makePlan();
  const tickets = [
    { id: 'T-01', title: 'scaffold the app', blocked: 'none', impl: ['AC-DASH-01'], areas: '`/`' },
    { id: 'T-02', title: 'add two', blocked: 'T-01, T-03', impl: ['AC-DASH-02', 'AC-DASH-03'], areas: '`src/two/`', done: 'it works twice' },
    { id: 'T-03', title: 'add three', blocked: 'T-01', impl: ['AC-DASH-03'], areas: '`src/three/`' },
  ];
  const after = makePlan({ tickets, version: '4', approved: '4' });
  const issues = ['T-01', 'T-02', 'T-03'].map((t, i) => syncedIssue(i + 1, t, before));
  issues[1].blockedBy = [1, 7]; // GitHub's native links, as the GraphQL read returns them
  const state = ghState(issues, [pr(11, 'T-02', { isDraft: false })]);
  const plan = parsePlan(after);
  const actions = syncActions({ plan, state, planTime: NOW });
  assert.deepEqual(actions.map((a) => [a.type, a.ticket]), [['update', 'T-02']]);
  const g = fakeGh();
  const [done] = await applySync({ actions, plan, specVersion: SYNC_SPEC, state, repo: REPO, ghRun: g.run, links: LINKS });
  assert.deepEqual(done.fields, ['Blocked by', 'Implements', 'Done when']);
  const [linkEdit, bodyEdit] = g.find('issue', 'edit', '2');
  assert.equal(linkEdit.args[linkEdit.args.indexOf('--add-blocked-by') + 1], '3', 'links are diffed against GitHub, not the old body');
  assert.equal(linkEdit.args[linkEdit.args.indexOf('--remove-blocked-by') + 1], '7');
  assert.equal(planTicket.parse(bodyEdit.input).hash, plan.tickets[1].hash);
  assert.equal(g.calls.at(-1), bodyEdit, 'the new marker is written last, so a failure before it is retried by the next run');
  const [onIssue] = g.find('issue', 'comment', '2');
  assert.deepEqual(planSync.parse(onIssue.input), { ticket: 'T-02', planVersion: '4' });
  assert.match(onIssue.input, /Plan v4 changed Blocked by, Implements, Done when of T-02\.\n\nCompare: https:\/\/github\.com\/o\/r\/compare\/v3\.\.\.new/);
  const [onPr] = g.find('pr', 'comment', '11');
  assert.match(onPr.input, /Back to draft: Plan v4 changed Blocked by, Implements, Done when\. `\/build` will rework it\./);
  assert.equal(g.find('pr', 'ready', '11', '--undo').length, 1);
});

test('R-SYNC-05: /build reworks a draft PR the sync changed, until the next push', () => {
  const planText = makePlan();
  const h = hashes(planText);
  const synced = comment(planSync.format({ ticket: 'T-02', planVersion: 3 }), minutesAgo(2));
  const github = { issues: ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t))), prs: [
    pr(10, 'T-01', { state: 'MERGED', isDraft: false }), pr(11, 'T-02', { headDate: minutesAgo(5), comments: [synced] })] };
  const s = computeState({ briefFiles: BRIEF, now: NOW, specText: makeSpec(), planText, github, planTime: minutesAgo(120), worktrees: [], mine: ['T-02'] });
  assert.ok(s.details.some((d) => d.kind === 'rework' && /Plan v3 changed the entry/.test(d.text)), JSON.stringify(s.details));
  github.prs[1] = pr(11, 'T-02', { headDate: minutesAgo(1), comments: [synced] });
  const later = computeState({ briefFiles: BRIEF, now: NOW, specText: makeSpec(), planText, github, planTime: minutesAgo(120), worktrees: [], mine: ['T-02'] });
  assert.ok(later.details.some((d) => d.ticket === 'T-02' && d.kind === 'in-flight'));
});

test('R-SYNC-04: an Issue closed as completed, or a merged Ticket, is never touched', () => {
  const before = makePlan();
  const after = makePlan({ tickets: [
    { id: 'T-01', title: 'scaffold the app again', blocked: 'none', impl: ['AC-DASH-01'], areas: '`/`' },
    { id: 'T-02', title: 'add two again', blocked: 'T-01', impl: ['AC-DASH-02'], areas: '`src/two/`' },
    { id: 'T-03', title: 'add three', blocked: 'T-01', impl: ['AC-DASH-03'], areas: '`src/three/`' },
  ] });
  const state = ghState([
    syncedIssue(1, 'T-01', before, { state: 'CLOSED', stateReason: 'COMPLETED' }),
    syncedIssue(2, 'T-02', before),
    syncedIssue(3, 'T-03', before),
  ], [pr(12, 'T-02', { state: 'MERGED', isDraft: false })]);
  assert.deepEqual(syncActions({ plan: parsePlan(after), state, planTime: NOW }), []);
});

test('R-SYNC-06: a dropped Ticket closes its Issue as not planned and its open PR unmerged, keeping the branch, and prunes the worktree', async () => {
  const before = makePlan();
  const after = makePlan({ version: '4', approved: '4' }).replace('### T-03 · add three', '### ~~T-03 · add three~~ dropped in v4: folded into T-02');
  const plan = parsePlan(after);
  assert.equal(plan.tickets[2].dropReason, 'dropped in v4: folded into T-02');
  const state = ghState(['T-01', 'T-02', 'T-03'].map((t, i) => syncedIssue(i + 1, t, before)), [pr(13, 'T-03')]);
  const actions = syncActions({ plan, state, planTime: NOW });
  assert.deepEqual(actions, [{ type: 'drop', ticket: 'T-03', issue: 3, pr: 13, reason: 'dropped in v4: folded into T-02' }]);
  const g = fakeGh();
  const pruned = [];
  await applySync({ actions, plan, specVersion: SYNC_SPEC, state, repo: REPO, ghRun: g.run, links: LINKS, pruneWorktree: async (t) => { pruned.push(t); return { removed: true }; } });
  const [close] = g.find('pr', 'close', '13');
  assert.equal(close.args.includes('--delete-branch') || close.args.includes('-d'), false, 'the branch is kept');
  assert.match(close.args[close.args.indexOf('--comment') + 1], /Plan v4 drops T-03 \(dropped in v4: folded into T-02\)/);
  assert.deepEqual(pruned, ['T-03']);
  const [closeIssue] = g.find('issue', 'close', '3');
  assert.equal(closeIssue.args[closeIssue.args.indexOf('--reason') + 1], 'not planned');
});

test('R-SYNC-07: a spec or plan halt the new Plan names loses its label, with a comment linking it; others are left', async () => {
  const planText = makePlan({ changelog: '| 3 | 2026-12-08 | 0.2 | from halt on T-02: edited T-02 |' });
  const halt = (t, kind) => comment(pipelineHalt.format({ ticket: t, kind }), minutesAgo(90), `https://github.com/o/r/pull/1#halt-${t}`);
  const state = ghState(
    ['T-01', 'T-02', 'T-03'].map((t, i) => syncedIssue(i + 1, t, planText, t === 'T-03' ? { labels: ['pipeline:ticket', 'pipeline:halted'], comments: [halt('T-03', 'spec')] } : {})),
    [pr(11, 'T-02', { labels: ['pipeline:halted'], comments: [halt('T-02', 'plan')] })],
  );
  const plan = parsePlan(planText);
  const actions = syncActions({ plan, state, planTime: minutesAgo(30) });
  assert.deepEqual(actions.map((a) => [a.type, a.ticket, a.target.type, a.target.number]), [['clear-halt', 'T-02', 'pr', 11]]);
  assert.deepEqual(syncActions({ plan, state, planTime: minutesAgo(120) }), [], 'a halt raised after this Plan version stays');
  const g = fakeGh();
  await applySync({ actions, plan, specVersion: SYNC_SPEC, state, repo: REPO, ghRun: g.run, links: LINKS });
  assert.deepEqual(g.find('pr', 'edit', '11')[0].args.slice(3, 5), ['--remove-label', 'pipeline:halted']);
  assert.equal(g.calls.at(-1).args[1], 'edit', 'the comment goes first, so a lost comment is never left behind a removed label');
  assert.match(g.find('pr', 'comment', '11')[0].input, /Plan v3 settles this `plan` halt \(https:\/\/github\.com\/o\/r\/pull\/1#halt-T-02\)/);
});

test('pipeline-sync: an Issue render round-trips its fields, ignoring Issue numbers', () => {
  const body = renderFor(makePlan(), 'T-02');
  const keys = parseIssueRender(body);
  assert.equal(keys['Blocked by'], 'T-01');
  assert.equal(keys['Done when'], '- it works');
  assert.deepEqual(changedFields(body, renderFor(makePlan(), 'T-02', new Map([['T-01', 9]])), 't', 't'), []);
});

// ---------- ac-trace ----------

const traceSpec = (rows) => parseSpec(makeSpec({ acs: [] }).replace('|---|---|---|---|\n', `|---|---|---|---|\n${rows.join('\n')}\n`));

test('R-DONE-02: ac-trace and the done check read the same test-name index', () => {
  const { root } = project({ files: { 'src/app/queue.spec.ts': "describe('queue', () => { it('AC-DASH-01 shows the queue', () => {}); });\n" } });
  writeFileSync(join(root, 'body.md'), '## 3. Acceptance Criteria\nImplements: AC-DASH-01, AC-DASH-02\n');
  const r = spawnSync(process.execPath, [join(PIPELINE, 'ac-trace.mjs'), '--root', root, '--body-file', join(root, 'body.md')], { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /AC-DASH-02 \(Verify: e2e\) has no test name citing it/);
  assert.doesNotMatch(r.stdout, /AC-DASH-01 \(Verify/);
  assert.deepEqual(testNameIndex(root).get('AC-DASH-01'), [{ file: 'src/app/queue.spec.ts', name: 'AC-DASH-01 shows the queue' }]);
  const source = readFileSync(join(PIPELINE, 'ac-trace.mjs'), 'utf8') + readFileSync(join(PIPELINE, 'pipeline-status.mjs'), 'utf8');
  assert.equal(source.match(/testNameIndex\b.*from '\.\/lib\/local\.mjs'/g)?.length, 2, 'both scripts import the one index from lib/');
});

test('R-DONE-03: ac-trace checks only the PR\'s own Implements line; a retired AC named there fails', () => {
  const spec = traceSpec([
    '| AC-A-01 | One. | unit | B |',
    '| ~~AC-A-02~~ | ~~Two.~~ Superseded by AC-A-03. | e2e | B |',
    '| AC-A-03 | Three. | e2e | B |',
    '| AC-A-04 | Four. | review | B |',
  ]);
  const index = new Map([['AC-A-01', [{ file: 'a.spec.ts', name: 'AC-A-01 works' }]]]);
  assert.equal(acTrace({ body: 'Implements: AC-A-01, AC-A-04', spec, index }).ok, true, 'AC-A-03 is untested but not this PR\'s');
  const retired = acTrace({ body: 'Implements: AC-A-02', spec, index });
  assert.deepEqual(retired.problems, ['AC-A-02 is superseded by AC-A-03']);
  assert.equal(acTrace({ body: '<!-- Implements: AC-… -->\nno line', spec, index }).ok, false, 'the template hint is not the line');
  assert.equal(acTrace({ body: 'Implements: none', spec, index }).ok, true);
});

test('RT-05, R-KIT-09: on a push to main, ac-trace succeeds without checking; on a PR it reads the current body through the API, not the event (B-67)', () => {
  const { root, dir } = project();
  const push = spawnSync(process.execPath, [join(PIPELINE, 'ac-trace.mjs'), '--root', root], { encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: 'push', GITHUB_STEP_SUMMARY: '' } });
  assert.equal(push.status, 0);
  writeFileSync(join(dir, 'event.json'), JSON.stringify({ pull_request: { number: 7, body: 'Implements: none' } }));
  const gh = ghBin(dir, {}, { 'repos/o/r/pulls/7': { number: 7, body: 'Implements: AC-DASH-03' } });
  const env = { ...gh.env, GITHUB_EVENT_NAME: 'pull_request', GITHUB_EVENT_PATH: join(dir, 'event.json'), GITHUB_REPOSITORY: 'o/r', GITHUB_STEP_SUMMARY: '' };
  const prRun = spawnSync(process.execPath, [join(PIPELINE, 'ac-trace.mjs'), '--root', root], { encoding: 'utf8', env });
  assert.equal(prRun.status, 1, 'the stale event body says none; the API body names an uncited AC');
  assert.match(prRun.stdout, /AC-DASH-03/);
  assert.deepEqual(gh.log().map((c) => c.args.join(' ')), ['api repos/o/r/pulls/7']);
  const noApi = spawnSync(process.execPath, [join(PIPELINE, 'ac-trace.mjs'), '--root', root], { encoding: 'utf8', env: { ...env, PATH: '/nonexistent' } });
  assert.notEqual(noApi.status, 0);
  assert.match(noApi.stderr + noApi.stdout, /through the API/);
});

// ---------- CLIs end to end, with a gh stand-in on PATH ----------

function ghBin(dir, graphqlData, rest = {}) {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(dir, 'graphql.json'), JSON.stringify({ data: graphqlData }));
  writeFileSync(join(dir, 'rest.json'), JSON.stringify(rest));
  writeFileSync(join(bin, 'gh'), `#!${process.execPath}
const fs = require('fs');
const args = process.argv.slice(2);
const input = args.includes('-') ? fs.readFileSync(0, 'utf8') : '';
fs.appendFileSync(${JSON.stringify(join(dir, 'gh.log'))}, JSON.stringify({ args, input }) + '\\n');
const n = fs.readFileSync(${JSON.stringify(join(dir, 'gh.log'))}, 'utf8').trim().split('\\n').length;
const rest = JSON.parse(fs.readFileSync(${JSON.stringify(join(dir, 'rest.json'))}, 'utf8'));
const path = args.find((a) => a.startsWith('repos/'));
if (args[0] === 'api' && args[1] === 'graphql') process.stdout.write(fs.readFileSync(${JSON.stringify(join(dir, 'graphql.json'))}, 'utf8'));
else if (args[0] === 'api' && path && path in rest) process.stdout.write(JSON.stringify(rest[path]));
else if (args[0] === 'label' && args[1] === 'list') process.stdout.write('[{"name":"pipeline:ticket"},{"name":"pipeline:halted"}]');
else if (args[0] === 'issue' && args[1] === 'create') process.stdout.write('https://github.com/o/r/issues/' + n + '\\n');
else if (args[1] === 'comment') process.stdout.write('https://github.com/o/r/pull/' + args[2] + '#issuecomment-' + n + '\\n');
`);
  chmodSync(join(bin, 'gh'), 0o755);
  return { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, log: () => readFileSync(join(dir, 'gh.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) };
}

const asGithub = (url) => `remote=$(git config remote.origin.url) && git config remote.origin.url ${url} && git config url.$remote.insteadOf ${url}`;

test('R-SYNC-02: pipeline-sync end to end creates the Issues, and --dry-run only lists them', () => {
  const { dir, root } = project();
  sh(asGithub('https://github.com/o/r.git'), root);
  const gh = ghBin(dir, { repository: { issues: { nodes: [] }, pullRequests: { nodes: [] } } });
  const dry = spawnSync(process.execPath, [join(PIPELINE, 'pipeline-sync.mjs'), '--root', root, '--dry-run'], { encoding: 'utf8', env: gh.env });
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(JSON.parse(dry.stdout).actions.length, 3);
  assert.deepEqual(gh.log().map((c) => c.args[0]), ['api'], 'a dry run only reads');
  const real = spawnSync(process.execPath, [join(PIPELINE, 'pipeline-sync.mjs'), '--root', root], { encoding: 'utf8', env: gh.env });
  assert.equal(real.status, 0, real.stderr);
  const creates = gh.log().filter((c) => c.args[0] === 'issue' && c.args[1] === 'create');
  assert.deepEqual(creates.map((c) => c.args[3]), ['T-01: scaffold the app', 'T-02: add two', 'T-03: add three']);
  assert.ok(creates.every((c) => c.args.join(' ').includes('-R o/r')), 'every write names the repo');
  assert.match(creates[0].input, /^<!-- plan-ticket: T-01 plan-version: 3 hash: [0-9a-f]{12} -->/);
  assert.equal(JSON.parse(real.stdout).actions.length, 3);
});

test('R-BUILD-12: ticket-mark halt end to end, reading the body file', () => {
  const { dir, root } = project();
  sh(asGithub('https://github.com/o/r.git'), root);
  const planText = makePlan();
  const h = hashes(planText);
  const node = (n, t) => ({ number: n, title: `${t}: x`, state: 'OPEN', stateReason: null, body: planTicket.format({ ticket: t, planVersion: 3, hash: h.get(t) }), labels: { nodes: [] }, comments: { nodes: [] } });
  const gh = ghBin(dir, { repository: { issues: { nodes: [node(1, 'T-01'), node(2, 'T-02')] }, pullRequests: { nodes: [] } } });
  writeFileSync(join(dir, 'halt.md'), 'what happened\n');
  const r = spawnSync(process.execPath, [join(PIPELINE, 'ticket-mark.mjs'), 'halt', 'T-02', '--kind', 'env', '--body-file', join(dir, 'halt.md'), '--root', root], { encoding: 'utf8', env: gh.env });
  assert.equal(r.status, 0, r.stderr);
  const calls = gh.log().slice(1);
  assert.deepEqual(calls.map((c) => c.args.slice(0, 3)), [['issue', 'edit', '2'], ['issue', 'comment', '2']]);
  assert.match(calls[1].input, /^<!-- pipeline-halt: T-02 kind: env -->\n\*\*Pipeline · \/build\*\*\n\nwhat happened/);
  const bad = spawnSync(process.execPath, [join(PIPELINE, 'ticket-mark.mjs'), 'halt', 'T-2', '--root', root], { encoding: 'utf8', env: gh.env });
  assert.equal(bad.status, 1);
});

test('R-STATE-13: document times are UTC, so they compare with GitHub timestamps whatever the local zone', async () => {
  const { root } = project();
  const { documentTime } = await import('../lib/local.mjs');
  writeFileSync(join(root, 'specs', 'plan.md'), makePlan({ version: '9', approved: '9' }));
  sh(`GIT_COMMITTER_DATE='2026-12-07T13:00:00+05:00' ${GIT} commit -qam tz`, root);
  assert.equal(documentTime(root, 'specs/plan.md'), '2026-12-07T08:00:00.000Z');
});

test('R-BUILD-08: ticket-mark comments reads a human\'s review bodies and line comments, newest last, marking those after the head', () => {
  const p = { number: 11, head: { oid: 'abcdef1234567', date: minutesAgo(30) } };
  const out = reviewComments({
    ticket: 'T-02', pr: p,
    reviews: [[
      { user: { login: 'hum' }, state: 'COMMENTED', body: '', submitted_at: minutesAgo(50), html_url: 'u0' },
      { user: { login: 'hum' }, state: 'CHANGES_REQUESTED', body: 'Please rename.', submitted_at: minutesAgo(10), html_url: 'u2' },
      { user: { login: 'hum' }, state: 'PENDING', body: 'draft', submitted_at: null, html_url: 'u3' },
      { user: { login: 'hum' }, state: 'COMMENTED', body: 'Old note.', submitted_at: minutesAgo(40), html_url: 'u1' },
    ]],
    lineComments: [[
      { user: { login: 'hum' }, path: 'src/a.ts', line: 7, body: 'Use a signal.', created_at: minutesAgo(10), html_url: 'c1' },
      { user: { login: 'hum' }, path: 'src/b.ts', line: null, original_line: 3, in_reply_to_id: 5, body: 'Outdated.', created_at: minutesAgo(45), html_url: 'c2' },
    ]],
  });
  assert.equal(out.head, 'abcdef1');
  assert.deepEqual(out.reviews.map((r) => [r.url, r.since_head]), [['u1', false], ['u2', true]], 'empty and pending reviews are left out');
  assert.deepEqual(out.line_comments.map((c) => [c.path, c.line, c.outdated, c.since_head, c.reply_to]), [['src/b.ts', 3, true, false, 5], ['src/a.ts', 7, false, true, null]]);
});

test('R-BUILD-08: ticket-mark comments end to end only reads (three GETs, no write flags), and refuses without an open PR', () => {
  const { dir, root } = project();
  sh(asGithub('https://github.com/o/r.git'), root);
  const prNode = { number: 11, title: 'x', state: 'OPEN', isDraft: true, headRefName: 'ticket/T-02-add-two', mergeable: 'MERGEABLE', body: '', url: 'https://github.com/o/r/pull/11',
    labels: { nodes: [] }, comments: { nodes: [] }, latestReviews: { nodes: [] },
    commits: { nodes: [{ commit: { oid: 'abcdef1234567', committedDate: minutesAgo(30), statusCheckRollup: null } }] } };
  const gh = ghBin(dir, { repository: { issues: { nodes: [] }, pullRequests: { nodes: [prNode] } } }, {
    'repos/o/r/pulls/11/reviews': [[{ user: { login: 'hum' }, state: 'CHANGES_REQUESTED', body: 'Rename it.', submitted_at: minutesAgo(5), html_url: 'r1' }]],
    'repos/o/r/pulls/11/comments': [[{ user: { login: 'hum' }, path: 'src/a.ts', line: 2, body: 'Here.', created_at: minutesAgo(5), html_url: 'c1' }]],
    'repos/o/r/issues/11/comments': [[{ user: { login: 'hum' }, body: '/rework rename it', created_at: minutesAgo(4), html_url: 'i1' }]],
  });
  const r = spawnSync(process.execPath, [join(PIPELINE, 'ticket-mark.mjs'), 'comments', 'T-02', '--root', root], { encoding: 'utf8', env: gh.env });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.pr, 11);
  assert.equal(out.reviews[0].body, 'Rename it.');
  assert.equal(out.line_comments[0].path, 'src/a.ts');
  const rest = gh.log().filter((c) => c.args[0] === 'api' && c.args[1] !== 'graphql');
  assert.equal(out.comments[0].instructions, 'rename it');
  assert.equal(rest.length, 3);
  for (const c of rest) assert.ok(!c.args.some((a) => ['-X', '--method', '-f', '-F', '--field', '--raw-field', '--input'].includes(a)), `read only: ${c.args.join(' ')}`);
  const none = spawnSync(process.execPath, [join(PIPELINE, 'ticket-mark.mjs'), 'comments', 'T-03', '--root', root], { encoding: 'utf8', env: gh.env });
  assert.equal(none.status, 1);
  assert.match(none.stderr + none.stdout, /no open PR/);
});

// ---------- v0.4: rework, early adoption, person actions, the writer line ----------

test('R-BUILD-20: ticket-mark rework comments first, then removes the label, then sends a ready PR back to draft', () => {
  const g = fakeGh();
  const ready = pr(11, 'T-02', { isDraft: false, labels: ['pipeline:rework'] });
  const r = markRework({ repo: REPO, state: ghState([], [ready]), ticket: 'T-02', reasons: 'sent back by the person (pipeline:rework)', ghRun: g.run });
  assert.deepEqual(g.calls.map((c) => c.args.slice(0, 4)), [['pr', 'comment', '11', '--body-file'], ['pr', 'edit', '11', '--remove-label'], ['pr', 'ready', '11', '--undo']]);
  assert.deepEqual(pipelineRework.parse(g.calls[0].input), { ticket: 'T-02', by: 'person' });
  assert.match(g.calls[0].input, /Review rounds start again from 1/);
  assert.equal(r.by, 'person');
  const g2 = fakeGh();
  markRework({ repo: REPO, state: ghState([], [pr(11, 'T-02', { isDraft: true })]), ticket: 'T-02', reasons: 'halt label removed', ghRun: g2.run });
  assert.deepEqual(g2.calls.map((c) => c.args.slice(0, 2)), [['pr', 'comment']], 'a draft keeps its state, and there is no label to remove');
  assert.deepEqual(pipelineRework.parse(g2.calls[0].input), { ticket: 'T-02', by: 'pipeline' });
  assert.throws(() => markRework({ repo: REPO, state: ghState([], [ready]), ticket: 'T-02', reasons: ' ', ghRun: g.run }), /--reasons is empty/);
  assert.throws(() => markRework({ repo: REPO, state: ghState([], []), ticket: 'T-02', reasons: 'x', ghRun: g.run }), /no open PR/);
});

test('R-BUILD-11, R-BUILD-20: rework the person asks for restarts the round count; a Pipeline rework does not', () => {
  const rev = (round, m) => comment(pipelineReview.format({ ticket: 'T-02', round }), minutesAgo(m));
  const person = comment(pipelineRework.format({ ticket: 'T-02', by: 'person' }), minutesAgo(25));
  const pipeline = comment(pipelineRework.format({ ticket: 'T-02', by: 'pipeline' }), minutesAgo(25));
  assert.equal(reviewRounds([rev(1, 60), rev(2, 50), rev(3, 40), person, rev(1, 10)], 'T-02').length, 1);
  assert.equal(reviewRounds([rev(1, 60), rev(2, 50), pipeline, rev(3, 10)], 'T-02').length, 3);
});

test('R-BUILD-08, R-BUILD-20: ticket-mark comments returns the person\'s comments, a /rework one as a request until a pipeline-rework marker takes it', () => {
  const p = pr(11, 'T-02', { isDraft: false, headDate: minutesAgo(30) });
  const c = (body, m, url) => ({ user: { login: 'hum' }, body, created_at: minutesAgo(m), html_url: url });
  const out = reviewComments({ ticket: 'T-02', pr: p, issueComments: [[
    c('/rework scope the locator\nto the table', 10, 'a'),
    c(`${writerLine.format('reviewer')}\n\nmismatch evidence`, 9, 'b'),
    c('looks fine to me', 8, 'c'),
  ]] });
  assert.deepEqual(out.comments.map((x) => x.url), ['a', 'c'], 'the Pipeline\'s comments are left out');
  assert.deepEqual([out.comments[0].request, out.comments[0].instructions], [true, 'scope the locator\nto the table']);
  const taken = reviewComments({ ticket: 'T-02', pr: p, issueComments: [[c('/rework x', 10, 'a'), c(`${pipelineRework.format({ ticket: 'T-02', by: 'person' })}\n${writerLine.format('/build')}\n\nRework started`, 5, 'm')]] });
  assert.equal(taken.comments.length, 1);
  assert.equal(taken.comments[0].request, false);
});

test('R-NEXT-09, R-BUILD-16: ticket-mark stopped needs 2 quiet minutes; adopt then accepts the draft without the 30 minutes', () => {
  const g = fakeGh();
  assert.throws(() => markStopped({ repo: REPO, state: ghState([], [pr(11, 'T-02', { headDate: minutesAgo(1) })]), ticket: 'T-02', now: NOW, ghRun: g.run }), /quiet for 2 min/);
  assert.throws(() => markStopped({ repo: REPO, state: ghState([], [pr(11, 'T-02', { isDraft: false, headDate: minutesAgo(9) })]), ticket: 'T-02', now: NOW, ghRun: g.run }), /not a draft/);
  const draft = pr(11, 'T-02', { headDate: minutesAgo(9) });
  markStopped({ repo: REPO, state: ghState([], [draft]), ticket: 'T-02', now: NOW, ghRun: g.run });
  assert.deepEqual(pipelineStopped.parse(g.calls.at(-1).input), { ticket: 'T-02' });
  assert.throws(() => markAdopt({ repo: REPO, state: ghState([], [draft]), ticket: 'T-02', now: NOW, ghRun: g.run }), /possibly live/, 'without the confirmation: 30 minutes');
  const confirmed = pr(11, 'T-02', { headDate: minutesAgo(9), comments: [comment(g.calls.at(-1).input, minutesAgo(1))] });
  const r = markAdopt({ repo: REPO, state: ghState([], [confirmed]), ticket: 'T-02', now: NOW, ghRun: g.run });
  assert.equal(r.pr, 11);
  assert.match(g.calls.at(-1).input, /commits first as adopted work/);
});

test('R-BUILD-21: ticket-mark person-action opens one labelled Issue saying what to do, and refuses a second', () => {
  const g = fakeGh();
  const r = markPersonAction({ repo: REPO, state: ghState([], []), ticket: 'T-06', body: 'Create the Render service from render.yaml after merging PR #29\nThen comment its URL here.', ghRun: g.run });
  const [create] = g.find('issue', 'create');
  assert.equal(create.args[create.args.indexOf('--title') + 1], 'T-06: needs from you: Create the Render service from render.yaml after merging PR #29');
  assert.equal(create.args[create.args.indexOf('--label') + 1], 'pipeline:person-action');
  assert.deepEqual(personAction.parse(create.input), { ticket: 'T-06' });
  assert.ok(writerLine.test(create.input));
  assert.equal(r.issue, 1);
  const open = { number: 9, state: 'OPEN', body: `${personAction.format({ ticket: 'T-06' })}\nx`, labels: [], comments: [] };
  assert.throws(() => markPersonAction({ repo: REPO, state: ghState([open], []), ticket: 'T-06', body: 'again', ghRun: g.run }), /already has an open person-action Issue, #9/);
  assert.throws(() => markPersonAction({ repo: REPO, state: ghState([], []), ticket: 'T-06', body: '  ', ghRun: g.run }), /empty/);
});

test('R-GIT-13: every comment a script writes starts, after its marker, with the Pipeline\'s writer line', async () => {
  const g = fakeGh();
  const head = pr(11, 'T-02', { headDate: minutesAgo(45) });
  const state = ghState([issue(2, 'T-02', 'a'.repeat(12))], [head]);
  markHalt({ repo: REPO, state, ticket: 'T-02', kind: 'env', body: 'x', ghRun: g.run });
  markAdopt({ repo: REPO, state, ticket: 'T-02', now: NOW, ghRun: g.run });
  markStopped({ repo: REPO, state, ticket: 'T-02', now: NOW, ghRun: g.run });
  markReview({ repo: REPO, state, ticket: 'T-02', verdict: 'pass', body: REVIEW_BODY, entryHash: 'abcdefabcdef', ghRun: g.run });
  markRework({ repo: REPO, state, ticket: 'T-02', reasons: 'halt label removed', ghRun: g.run });
  const comments = g.calls.filter((c) => c.args[1] === 'comment');
  assert.equal(comments.length, 5);
  for (const c of comments) assert.ok(writerLine.test(c.input), c.input);
  assert.match(comments[3].input, /\*\*Pipeline · reviewer\*\*/);
  const before = makePlan();
  const after = makePlan({ tickets: [{ id: 'T-01', title: 'scaffold the app', blocked: 'none', impl: ['AC-DASH-01'], areas: '`/`' }, { id: 'T-02', title: 'add two', blocked: 'T-01', impl: ['AC-DASH-02'], areas: '`src/two/`', done: 'changed' }, { id: 'T-03', title: 'add three', blocked: 'T-01', impl: ['AC-DASH-03'], areas: '`src/three/`' }], version: '4', approved: '4' });
  const issues = ['T-01', 'T-02', 'T-03'].map((t, i) => syncedIssue(i + 1, t, before));
  const sstate = ghState(issues, [pr(11, 'T-02', { isDraft: false })]);
  const plan = parsePlan(after);
  const s = fakeGh();
  await applySync({ actions: syncActions({ plan, state: sstate, planTime: NOW }), plan, specVersion: SYNC_SPEC, state: sstate, repo: REPO, ghRun: s.run, links: LINKS });
  const syncComments = s.calls.filter((c) => c.args[1] === 'comment');
  assert.equal(syncComments.length, 2);
  for (const c of syncComments) assert.match(c.input, /^<!-- plan-sync: T-02 plan-version: 4 -->\n\*\*Pipeline · pipeline-sync\*\*/);
  assert.equal(writerLine.test('/rework please'), false, 'the person\'s comments never carry it');
});
