import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { computeState, thenLine, mainCi } from '../lib/state.mjs';
import { normalize, latestContexts } from '../lib/github.mjs';
import { pipelineRework, pipelineStopped, writerLine } from '../lib/markers.mjs';

import { NOW, minutesAgo, sha, BRIEF, makeSpec, makePlan, DEFAULT_TICKETS, hashes, issue, pr, green, reviewer, haltComment, mainOf, redCi, runningCi, personActionIssue } from './helpers.mjs';

function run(over = {}) {
  return computeState({ briefFiles: BRIEF, now: NOW, maxTickets: 3, templateVersion: '1.0.0', planTime: minutesAgo(120), worktrees: [], ...over });
}

// Approved Spec and Plan, all three Tickets published, T-01 merged.
function buildWorld(prsFor = () => [], issueOpts = {}) {
  const planText = makePlan();
  const h = hashes(planText);
  const issues = ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t), issueOpts[t]));
  const prs = [pr(10, 'T-01', { state: 'MERGED', isDraft: false, contexts: green([reviewer('success', 'T-01', h.get('T-01'))]), body: 'Implements: AC-DASH-01' }), ...prsFor(h)];
  return { specText: makeSpec(), planText, github: { issues, prs }, h };
}

// ---------- Spec stage ----------

test('R-STATE-04: no Brief file gives blocked with "drop the Brief into specs/"', () => {
  const s = run({ briefFiles: [] });
  assert.deepEqual([s.stage, s.state, s.next_action], ['none', 'blocked', 'drop the Brief into specs/']);
});

test('R-STATE-05: Brief files and no Spec make /spec due', () => {
  const s = run({ specText: null });
  assert.deepEqual([s.stage, s.state], ['spec', 'due']);
});

test('R-STATE-06: a changed or unlisted Brief file makes /spec due', () => {
  const changed = run({ specText: makeSpec(), briefFiles: [{ path: 'specs/brief.pdf', sha256: sha('edited') }] });
  assert.deepEqual([changed.stage, changed.state], ['spec', 'due']);
  assert.match(changed.next_action, /changed: specs\/brief\.pdf/);
  const unlisted = run({ specText: makeSpec(), briefFiles: [...BRIEF, { path: 'specs/notes.md', sha256: sha('n') }] });
  assert.match(unlisted.next_action, /not in the Spec: specs\/notes\.md/);
});

test('R-STATE-07: an open question makes /spec due with the fixed next_action', () => {
  const s = run({ specText: makeSpec({ questions: '### Q-01: Font · `open`\n**Answer:** Inter\n' }) });
  assert.deepEqual([s.stage, s.state], ['spec', 'due']);
  assert.equal(s.next_action, 'answer 1 open questions: run /next (or fill their Answer lines in specs/spec.md first)');
});

test('R-STATE-08: an unfinished Spec keeps /spec due', () => {
  const s = run({ specText: makeSpec({ status: 'draft' }) });
  assert.deepEqual([s.stage, s.state], ['spec', 'due']);
  assert.ok(s.details.some((d) => d.kind === 'spec-check'));
});

test('R-STATE-09: an unapproved or stale Spec approval is the Spec Gate, listing agent Decisions', () => {
  const s = run({ specText: makeSpec({ approved: '0.1', decisions: '- **DEC-01** (agent: obvious typo): Fix it.\n' }) });
  assert.deepEqual([s.stage, s.state, s.gate], ['spec', 'gate', 'spec']);
  assert.equal(s.next_action, 'review specs/spec.md, then in its front matter set approval: approved_by: <your GitHub handle>, approved_at: <today, YYYY-MM-DD>, approved_version: 0.2, and save without formatting (VS Code: Save without Formatting)');
  assert.match(s.details[0].text, /DEC-01/);
});

test('R-STATE-11: an open Spec Gap no Spec entry cites makes /spec due; a cited one hands back to /plan', () => {
  const gap = '### G-01: Who edits? · `open`\n';
  const uncited = run({ specText: makeSpec(), planText: makePlan({ gaps: gap }) });
  assert.deepEqual([uncited.stage, uncited.state], ['spec', 'due']);
  const cited = run({ specText: makeSpec({ decisions: '- **DEC-04** (from G-01 (Plan v3)): Viewers see it disabled.\n' }), planText: makePlan({ gaps: gap }) });
  assert.deepEqual([cited.stage, cited.state], ['plan', 'due']);
  assert.ok(cited.details.some((d) => d.text === 'G-01 is open'));
});

// ---------- Plan stage ----------

test('R-STATE-12: a Spec version the Plan was not made from makes /plan due', () => {
  const s = run({ specText: makeSpec({ version: '0.3', approved: '0.3' }), planText: makePlan({ specVersion: '0.2' }) });
  assert.deepEqual([s.stage, s.state], ['plan', 'due']);
  assert.match(s.next_action, /v0\.2.*v0\.3/);
});

test('R-STATE-10: the /plan exit check names missing keys, T-01 blockers, bad waves and uncovered ACs', () => {
  const tickets = [
    { id: 'T-01', title: 'scaffold', blocked: 'none', impl: ['AC-DASH-01'], areas: '`/`' },
    { id: 'T-02', title: 'two', blocked: 'none', impl: ['AC-DASH-02'], areas: '`src/two/`' },
  ];
  const s = run({ specText: makeSpec(), planText: makePlan({ tickets, waves: '- **Wave 1:** T-01, T-02\n- **Wave 2:** T-03' }) });
  assert.deepEqual([s.stage, s.state], ['plan', 'due']);
  const texts = s.details.map((d) => d.text);
  assert.ok(texts.includes('T-02 is not blocked by T-01'));
  assert.ok(texts.includes('the Build order waves differ from the waves derived from Blocked by'));
  assert.ok(texts.includes("AC-DASH-03 is in no Ticket's Implements"));
});

test('R-STATE-10: a merged Ticket whose entry changed fails the exit check (frozen entries)', () => {
  const w = buildWorld();
  const edited = makePlan({ tickets: DEFAULT_TICKETS.map((t) => (t.id === 'T-01' ? { ...t, done: 'it works differently' } : t)) });
  const s = run({ specText: w.specText, planText: edited, github: w.github });
  assert.deepEqual([s.stage, s.state], ['plan', 'due']);
  assert.ok(s.details.some((d) => /T-01 is merged, but its entry changed/.test(d.text)));
});

test('R-STATE-14: the Plan Gate shows coverage, overlap warnings and the impact table', () => {
  const tickets = [
    ...DEFAULT_TICKETS.slice(0, 2),
    { id: 'T-03', title: 'add three', blocked: 'T-01', impl: ['AC-DASH-03'], areas: '`src/two/shared/`', done: 'changed' },
    { id: 'T-04', title: 'follow up', blocked: 'T-01', impl: ['AC-DASH-01'], areas: '`src/four/`', follows: 'T-01' },
  ];
  const w = buildWorld((h) => [pr(12, 'T-03', { isDraft: false })]);
  const s = run({ specText: w.specText, planText: makePlan({ tickets, approved: '2' }), github: w.github });
  assert.deepEqual([s.stage, s.state, s.gate], ['plan', 'gate', 'plan']);
  assert.ok(s.details.some((d) => d.kind === 'coverage' && d.text === 'AC-DASH-01 → T-01, T-04'));
  assert.ok(s.details.some((d) => d.kind === 'overlap' && /T-02 and T-03/.test(d.text)));
  const impact = s.details.filter((d) => d.kind === 'impact').map((d) => d.text);
  assert.ok(impact.includes('T-03 | PR #12 ready | PR → draft, rework'));
  assert.ok(impact.includes('T-04 | not published | follow-up added (follows T-01)'));
});

test('R-STATE-13: a spec halt no Q-NN cites makes /spec due; a plan halt newer than the Plan makes /plan due', () => {
  const specHalt = buildWorld((h) => [pr(11, 'T-02', { labels: ['pipeline:halted'], comments: [haltComment('T-02', 'spec', minutesAgo(10))] })]);
  let s = run(specHalt);
  assert.deepEqual([s.stage, s.state], ['spec', 'due']);
  s = run({ ...specHalt, specText: makeSpec({ questions: '### Q-07: Which? · `resolved` → DEC-07\nSource: halt on T-02 (PR #11, https://x/halt/T-02)\n**Answer:** A\n' }) });
  assert.notEqual(s.stage, 'spec', 'a cited spec halt no longer makes /spec due');

  const planHalt = buildWorld((h) => [pr(11, 'T-02', { labels: ['pipeline:halted'], comments: [haltComment('T-02', 'plan', minutesAgo(10))] })]);
  s = run({ ...planHalt, planTime: minutesAgo(60) });
  assert.deepEqual([s.stage, s.state], ['plan', 'due']);
  s = run({ ...planHalt, planTime: minutesAgo(1) });
  assert.ok(!s.details.some((d) => d.kind === 'sync' && /clear its label/.test(d.text)), 'a Plan version that does not name T-02 leaves its halt alone');
  s = run({ ...planHalt, planText: makePlan({ changelog: '| 3 | 2026-12-08 | 0.2 | from halt on T-02: edited T-02 |' }), planTime: minutesAgo(1) });
  assert.deepEqual([s.stage, s.state], ['build', 'due'], 'a plan halt older than the Plan is cleared by sync');
  assert.ok(s.details.some((d) => d.kind === 'sync' && /clear its label/.test(d.text)));
});

test('R-STATE-13: a question cites a spec halt by its comment URL, so a second spec halt on the same Ticket makes /spec due again', () => {
  const second = { ...haltComment('T-02', 'spec', minutesAgo(5)), url: 'https://x/halt/T-02-second' };
  const w = buildWorld((h) => [pr(11, 'T-02', { labels: ['pipeline:halted'], comments: [haltComment('T-02', 'spec', minutesAgo(90)), second] })]);
  const firstAsked = makeSpec({ questions: '### Q-07: Which? · `resolved` → DEC-07\nSource: halt on T-02 (PR #11, https://x/halt/T-02)\n**Answer:** A\n' });
  let s = run({ ...w, specText: firstAsked });
  assert.deepEqual([s.stage, s.state], ['spec', 'due'], 'the first halt\'s question does not cover the second halt');
  assert.ok(s.details.some((d) => d.kind === 'halted' && d.text.includes('https://x/halt/T-02-second')));
  const bare = makeSpec({ questions: '### Q-07: Which? · `resolved` → DEC-07\nSource: halt on T-02 (PR #11)\n**Answer:** A\n' });
  s = run({ ...w, specText: bare });
  assert.deepEqual([s.stage, s.state], ['spec', 'due'], 'a Source line without the halt URL cites no halt');
  const bothAsked = makeSpec({ questions: '### Q-07: Which? · `resolved` → DEC-07\nSource: halt on T-02 (PR #11, https://x/halt/T-02)\n**Answer:** A\n\n### Q-08: And? · `resolved` → DEC-08\nSource: halt on T-02 (PR #11, https://x/halt/T-02-second)\n**Answer:** B\n' });
  s = run({ ...w, specText: bothAsked });
  assert.notEqual(s.stage, 'spec');
});

// ---------- Build stage ----------

test('R-STATE-20: unpublished Tickets and ready Tickets make /build due', () => {
  const planText = makePlan();
  const s = run({ specText: makeSpec(), planText, github: { issues: [], prs: [] } });
  assert.deepEqual([s.stage, s.state], ['build', 'due']);
  assert.match(s.next_action, /sync 3 Issue change\(s\); start T-01/);
  const w = buildWorld();
  const ready = run(w);
  assert.match(ready.next_action, /start T-02, T-03/);
});

test('R-STATE-15: waiting names the blocker and its PR state', () => {
  const planText = makePlan();
  const h = hashes(planText);
  const github = { issues: ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t))), prs: [pr(10, 'T-01', { isDraft: false })] };
  const s = run({ specText: makeSpec(), planText, github });
  assert.ok(s.details.some((d) => d.text === 'T-02 waiting on T-01 (PR #10 in review)'));
});

test('R-STATE-15: rework covers changes requested, a changed entry, a removed halt label, and a red or conflicting ready PR', () => {
  const w = buildWorld((h) => [
    pr(11, 'T-02', { isDraft: false, reviews: [{ state: 'CHANGES_REQUESTED', submittedAt: minutesAgo(1) }] }),
    pr(12, 'T-03', { isDraft: true, contexts: [reviewer('success', 'T-03', 'ffffffffffff')] }),
  ]);
  const s = run(w);
  assert.deepEqual([s.stage, s.state], ['build', 'due']);
  assert.ok(s.details.some((d) => d.text === 'T-02 PR #11 needs rework: changes requested'));
  assert.ok(s.details.some((d) => d.text === 'T-03 PR #12 needs rework: Plan entry changed since review'));

  const halt = run(buildWorld((h) => [pr(11, 'T-02', { headDate: minutesAgo(20), comments: [haltComment('T-02', 'ci', minutesAgo(10))] })]));
  assert.ok(halt.details.some((d) => d.text === 'T-02 PR #11 needs rework: halt label removed'));

  const red = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: false, mergeable: 'CONFLICTING', contexts: [{ name: 'e2e', state: 'failure', description: '' }] })]));
  assert.ok(red.details.some((d) => d.text === 'T-02 PR #11 needs rework: conflicts with main, CI red'));
});

test('R-STATE-15: a quiet draft is abandoned after 30 minutes, possibly live before, in flight when this /build started it', () => {
  const quiet = (m) => buildWorld((h) => [pr(11, 'T-02', { headDate: minutesAgo(m) }), pr(12, 'T-03', { isDraft: false })]);
  const abandoned = run(quiet(31));
  assert.deepEqual([abandoned.state], ['due']);
  assert.ok(abandoned.details.some((d) => d.kind === 'abandoned' && d.ticket === 'T-02'));
  const live = run(quiet(10));
  assert.ok(live.details.some((d) => d.kind === 'possibly-live' && d.ticket === 'T-02'));
  const mine = run({ ...quiet(31), mine: ['T-02'] });
  assert.ok(mine.details.some((d) => d.kind === 'in-flight' && d.ticket === 'T-02'));
  const touched = run({ ...quiet(31), worktrees: [{ ticket: 'T-02', path: '/x', dirty: true, changedFiles: ['a.ts'], latestChange: minutesAgo(2) }] });
  assert.ok(touched.details.some((d) => d.kind === 'possibly-live' && d.ticket === 'T-02'), 'a recent file change in its worktree keeps it live');
  assert.ok(touched.details.some((d) => d.kind === 'dirty-worktree'));
});

test('R-STATE-03: due outranks gate: ready work is never held up by reviews', () => {
  const s = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: false })]));
  assert.deepEqual([s.state, s.next_action], ['due', 'run /next to start /build: start T-03']);
});

test('R-STATE-21: a ready PR with nothing due is the PR Gate; only Tickets in flight means wait', () => {
  const gate = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: false }), pr(12, 'T-03', { isDraft: false })]));
  assert.deepEqual([gate.stage, gate.state, gate.gate], ['build', 'gate', 'pr']);
  assert.equal(gate.next_action, 'review and merge PR #11 (T-02), then PR #12 (T-03): one at a time, and after each merge wait for main\'s CI to go green before merging the next');
  const w = buildWorld((h) => [pr(11, 'T-02', { isDraft: false }), pr(12, 'T-03', { isDraft: false })]);
  w.github.main = mainOf(['b2', runningCi()], ['b1', green()]);
  const running = run(w);
  assert.equal(running.gate, 'pr');
  assert.match(running.next_action, /^wait for main's CI on b200000 to finish, then review and merge PR #11/);
  assert.ok(running.details.some((d) => d.kind === 'main-ci' && /running on b200000/.test(d.text)));
  const wait = run(buildWorld((h) => [pr(11, 'T-02', { headDate: minutesAgo(5) }), pr(12, 'T-03', { headDate: minutesAgo(5) })]));
  assert.deepEqual([wait.state, wait.next_action], ['blocked', 'wait for the running /build (T-02, T-03)']);
});

test('R-STATE-16: a Halted Ticket or a PR closed unmerged gives blocked when nothing else is due', () => {
  const s = run(buildWorld((h) => [
    pr(11, 'T-02', { labels: ['pipeline:halted'], comments: [haltComment('T-02', 'ci', minutesAgo(10))] }),
    pr(12, 'T-03', { state: 'CLOSED', isDraft: false }),
  ]));
  assert.deepEqual([s.stage, s.state], ['build', 'blocked']);
  assert.match(s.next_action, /T-02 is halted \(ci\): see https:\/\/x\/halt\/T-02/);
  assert.match(s.next_action, /PR #12 \(T-03\) was closed without merging/);
});

test('R-BUILD-19: a Halted Ticket is not started, and Tickets waiting on it keep waiting', () => {
  const tickets = [...DEFAULT_TICKETS.slice(0, 2), { id: 'T-03', title: 'three', blocked: 'T-02', impl: ['AC-DASH-03'], areas: '`src/three/`' }];
  const planText = makePlan({ tickets });
  const h = hashes(planText);
  const github = {
    issues: ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t))),
    prs: [pr(10, 'T-01', { state: 'MERGED', isDraft: false }), pr(11, 'T-02', { labels: ['pipeline:halted'], comments: [haltComment('T-02', 'stuck', minutesAgo(10))] })],
  };
  const s = run({ specText: makeSpec(), planText, github });
  assert.equal(s.state, 'blocked');
  assert.ok(s.details.some((d) => d.text === 'T-03 waiting on T-02 (PR #11 halted)'));
});

test('R-STATE-17: done when every Ticket is merged or rejected; a rejected Ticket is a note and unblocks its dependants', () => {
  const tickets = [...DEFAULT_TICKETS, { id: 'T-04', title: 'readme', blocked: 'T-03', impl: ['AC-DASH-01'], areas: '`README.md`' }];
  const planText = makePlan({ tickets });
  const h = hashes(planText);
  const ok = (n, t, impl) => pr(n, t, { state: 'MERGED', isDraft: false, contexts: green([reviewer('success', t, h.get(t))]), body: `Implements: ${impl}` });
  const issues = ['T-01', 'T-02', 'T-03', 'T-04'].map((t, i) => issue(i + 1, t, h.get(t), t === 'T-03' ? { state: 'CLOSED', stateReason: 'NOT_PLANNED' } : {}));

  const before = run({ specText: makeSpec(), planText, github: { issues, prs: [ok(10, 'T-01', 'AC-DASH-01'), ok(11, 'T-02', 'AC-DASH-02')] } });
  assert.match(before.next_action, /start T-04/, 'T-04 starts although its blocker T-03 was rejected');

  const prs = [ok(10, 'T-01', 'AC-DASH-01'), ok(11, 'T-02', 'AC-DASH-02, AC-DASH-03'), ok(13, 'T-04', 'AC-DASH-01')];
  const testIndex = new Map(['AC-DASH-01', 'AC-DASH-02', 'AC-DASH-03'].map((id) => [id, [{ file: 'a.spec.ts', name: id }]]));
  const prCommits = new Map(prs.map((p) => [p.number, [{ oid: 'a'.repeat(40), message: 'feat: x\n\nPipeline-Agent: implementer T-02' }]]));
  const s = run({ specText: makeSpec(), planText, github: { issues, prs }, testIndex, prCommits });
  assert.deepEqual([s.stage, s.state, s.next_action], ['build', 'done', 'done']);
  assert.deepEqual(s.details.map((d) => d.kind), ['rejected']);
});

test('R-DONE-01: the done check warns on CI, reviewer status, hand-pushed commits, missing citations and stale citations', () => {
  const planText = makePlan();
  const h = hashes(planText);
  const issues = ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t)));
  const prs = [
    pr(10, 'T-01', { state: 'MERGED', isDraft: false, contexts: green([reviewer('success', 'T-01', h.get('T-01'))]), body: 'Implements: AC-DASH-01' }),
    pr(11, 'T-02', { state: 'MERGED', isDraft: false, contexts: [{ name: 'lint', state: 'failure', description: '' }], body: 'Implements: AC-DASH-02' }),
    pr(12, 'T-03', { state: 'MERGED', isDraft: false, contexts: green([reviewer('success', 'T-03', h.get('T-03'))]), body: 'Implements: none' }),
  ];
  const specText = makeSpec({ retired: '| ~~AC-DASH-09~~ | ~~Old.~~ superseded by AC-DASH-03 | | |' });
  const testIndex = new Map([['AC-DASH-01', [{ file: 'a', name: 'AC-DASH-01' }]], ['AC-DASH-02', [{ file: 'b', name: 'AC-DASH-02' }]], ['AC-DASH-09', [{ file: 'c.spec.ts', name: 'AC-DASH-09: old' }]]]);
  const prCommits = new Map([[10, [{ oid: 'b'.repeat(40), message: 'fix: by hand' }]]]);
  const s = run({ specText, planText, github: { issues, prs }, testIndex, prCommits });
  assert.equal(s.state, 'done');
  const texts = s.details.map((d) => d.text).join('\n');
  assert.match(texts, /T-02: PR #11 merged while lint was not green/);
  assert.match(texts, /T-02: PR #11 merged while e2e was not green/);
  assert.match(texts, /T-02: PR #11 merged while pipeline\/reviewer was not green/);
  assert.doesNotMatch(texts, /bypass/);
  assert.match(texts, /T-01: PR #10 has 1 commit\(s\) without the Pipeline-Agent trailer/);
  assert.match(texts, /AC-DASH-03: no test name on main cites it/);
  assert.match(texts, /AC-DASH-03: no merged PR's Implements line names it/);
  assert.match(texts, /AC-DASH-09 is superseded or dropped, but a test still cites it: c\.spec\.ts/);
  assert.match(s.next_action, /^done, with \d+ warning\(s\)$/);
});

test('R-STATE-19: --json echoes max_tickets and template_version', () => {
  const s = run({ briefFiles: [], maxTickets: 5, templateVersion: '9.9.9' });
  assert.equal(s.max_tickets, 5);
  assert.equal(s.template_version, '9.9.9');
});

// ---------- the command line ----------

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'pipeline-status.mjs');

function tempProject(files) {
  const dir = mkdtempSync(join(tmpdir(), 'pstatus-'));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}

const cli = (dir, args) => spawnSync(process.execPath, [CLI, '--root', dir, ...args], { encoding: 'utf8', env: { ...process.env, PIPELINE_MAX_TICKETS: '4' } });

test('R-STATE-02: prints the human block by default and the §6.3 JSON with --json', () => {
  const dir = tempProject({ 'specs/.gitkeep': '' });
  try {
    const human = cli(dir, []);
    assert.equal(human.stdout, 'Stage: none   State: blocked\nNext: drop the Brief into specs/\nThen: open a new session and run /next\n');
    const json = JSON.parse(cli(dir, ['--json']).stdout);
    assert.deepEqual(Object.keys(json), ['stage', 'state', 'gate', 'next_action', 'details', 'max_tickets', 'template_version']);
    assert.equal(json.max_tickets, 4);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('R-STATE-18: --hook reports from local files only, and says so, when GitHub is not reached', () => {
  const dir = tempProject({ 'specs/brief.pdf': 'brief', 'specs/spec.md': makeSpec(), 'specs/plan.md': makePlan() });
  try {
    const out = cli(dir, ['--hook']).stdout;
    assert.match(out, /^\(offline: GitHub not reached, local files only\)\nStage: build   State: blocked/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------- v0.4: Acceptance Run 2 findings ----------

const comment = (body, at) => ({ body, createdAt: at, url: `https://x/c/${at}` });

test('R-STATE-15, R-BUILD-20: a /rework comment or the pipeline:rework label on a ready PR is the person\'s send-back', () => {
  const s = run(buildWorld((h) => [
    pr(11, 'T-02', { isDraft: false, headDate: minutesAgo(10), comments: [comment('/rework scope the Filter locator to the table', minutesAgo(2))] }),
    pr(12, 'T-03', { isDraft: false, labels: ['pipeline:rework'] }),
  ]));
  assert.deepEqual([s.stage, s.state], ['build', 'due']);
  assert.ok(s.details.some((d) => d.text === 'T-02 PR #11 needs rework: sent back by the person (/rework)'), JSON.stringify(s.details));
  assert.ok(s.details.some((d) => d.text === 'T-03 PR #12 needs rework: sent back by the person (pipeline:rework)'));
});

test('R-STATE-15, R-BUILD-20: a send-back counts only on a ready PR, newer than the head and the latest pipeline-rework marker, and never from the Pipeline', () => {
  const older = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: false, headDate: minutesAgo(1), comments: [comment('/rework again', minutesAgo(5))] })]));
  assert.ok(older.details.some((d) => d.kind === 'in-review' && d.ticket === 'T-02'), 'older than the head: already reworked');
  const draft = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: true, headDate: minutesAgo(40), comments: [comment('/rework x', minutesAgo(35))] })]));
  assert.ok(!draft.details.some((d) => d.kind === 'rework'), 'a draft is its builder\'s');
  const own = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: false, headDate: minutesAgo(10), comments: [comment(`${writerLine.format('reviewer')}\n\n/rework is how you send it back`, minutesAgo(2))] })]));
  assert.ok(!own.details.some((d) => d.kind === 'rework'), 'a Pipeline comment is never a send-back');
  const taken = comment(`${pipelineRework.format({ ticket: 'T-02', by: 'person' })}\n${writerLine.format('/build')}\n\nreworking`, minutesAgo(1));
  const done = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: false, headDate: minutesAgo(10), comments: [comment('/rework x', minutesAgo(3)), taken] })]));
  assert.ok(!done.details.some((d) => d.kind === 'rework'), 'taken by the marker, so it never counts twice');
});

test('R-STATE-15: a rework already taken is in progress until the next push, so another session sees a live draft', () => {
  const taken = comment(`${pipelineRework.format({ ticket: 'T-02', by: 'pipeline' })}\n${writerLine.format('/build')}\n\nhalt label removed`, minutesAgo(3));
  const s = run(buildWorld((h) => [pr(11, 'T-02', { isDraft: true, headDate: minutesAgo(40), comments: [haltComment('T-02', 'ci', minutesAgo(30)), taken] })]));
  assert.ok(s.details.some((d) => d.kind === 'possibly-live' && d.ticket === 'T-02'), JSON.stringify(s.details));
});

test('R-STATE-15: a rework whose entry gained an unmerged blocker waits, its reasons kept (B-73)', () => {
  const tickets = [DEFAULT_TICKETS[0], { ...DEFAULT_TICKETS[1], blocked: 'T-01, T-03' }, DEFAULT_TICKETS[2]];
  const planText = makePlan({ tickets });
  const h = hashes(planText);
  const github = {
    issues: ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t))),
    prs: [pr(10, 'T-01', { state: 'MERGED', isDraft: false }), pr(11, 'T-02', { headDate: minutesAgo(40), comments: [haltComment('T-02', 'spec', minutesAgo(30))] })],
  };
  const s = run({ specText: makeSpec(), planText, github });
  const t2 = s.details.find((d) => d.ticket === 'T-02');
  assert.equal(t2.kind, 'waiting');
  assert.match(t2.text, /^T-02 waiting on T-03 \(not started\) \(then rework PR #11: halt label removed\)$/);
  assert.ok(s.details.some((d) => d.kind === 'ready' && d.ticket === 'T-03'));
});

test('R-STATE-15, R-NEXT-09: a draft the human confirmed stopped is abandoned after 2 quiet minutes', () => {
  const stopped = comment(pipelineStopped.format({ ticket: 'T-02' }), minutesAgo(1));
  const s = run(buildWorld((h) => [pr(11, 'T-02', { headDate: minutesAgo(9), comments: [stopped] })]));
  assert.ok(s.details.some((d) => d.kind === 'abandoned' && d.ticket === 'T-02' && /quiet for 9 min/.test(d.text)), JSON.stringify(s.details));
  const fresh = run(buildWorld((h) => [pr(11, 'T-02', { headDate: minutesAgo(1), comments: [comment(pipelineStopped.format({ ticket: 'T-02' }), minutesAgo(0.5))] })]));
  assert.ok(fresh.details.some((d) => d.kind === 'possibly-live'), 'under 2 minutes quiet');
  const after = run(buildWorld((h) => [pr(11, 'T-02', { headDate: minutesAgo(3), comments: [comment(pipelineStopped.format({ ticket: 'T-02' }), minutesAgo(9))] })]));
  assert.ok(after.details.some((d) => d.kind === 'possibly-live'), 'a push after the confirmation means it was live after all');
});

test('R-STATE-22: a red main with no fix Ticket makes /plan due, naming the commit and failing jobs', () => {
  const w = buildWorld();
  w.github.main = mainOf(['c3', green().map((c) => ({ ...c, state: 'failure', cancelled: true }))], ['c2', redCi('e2e')], ['c1', green()]);
  const s = run(w);
  assert.deepEqual([s.stage, s.state], ['plan', 'due']);
  assert.equal(s.next_action, 'run /next: main is red at c200000 (e2e), so /plan adds a Ticket that fixes it (if it is a flaky failure, re-run the failed jobs on GitHub instead)');
  assert.ok(s.details.some((d) => d.kind === 'main-ci' && d.text === 'main is red at c200000: e2e failed'), 'a cancelled run is skipped');
});

test('R-STATE-22: with a fix Ticket, only it starts; others wait on the red main', () => {
  const tickets = [...DEFAULT_TICKETS, { id: 'T-04', title: 'fix main', blocked: 'T-01', impl: ['AC-DASH-03'], areas: '`e2e/`', fixes: 'main at c200000' }];
  const planText = makePlan({ tickets });
  const h = hashes(planText);
  const github = {
    issues: ['T-01', 'T-02', 'T-03', 'T-04'].map((t, i) => issue(i + 1, t, h.get(t))),
    prs: [pr(10, 'T-01', { state: 'MERGED', isDraft: false })],
    main: mainOf(['c2', redCi('lint')]),
  };
  const s = run({ specText: makeSpec(), planText, github });
  assert.deepEqual([s.stage, s.state], ['build', 'due']);
  assert.ok(s.details.some((d) => d.kind === 'ready' && d.ticket === 'T-04'));
  assert.ok(s.details.some((d) => d.text === 'T-02 waiting on a red main (T-04 fixes it)'), JSON.stringify(s.details));
});

test('R-STATE-22: while main\'s CI runs after a red result, nothing new starts and /plan isn\'t due yet; no CI yet counts as green', () => {
  const w = buildWorld();
  w.github.main = mainOf(['c3', runningCi()], ['c2', redCi()]);
  const s = run(w);
  assert.equal(s.state, 'blocked');
  assert.ok(s.details.some((d) => d.text === 'T-02 waiting on main\'s CI running on c300000'), JSON.stringify(s.details));
  assert.equal(mainCi(mainOf(['c1', []])).state, 'green');
  assert.equal(mainCi(undefined).state, 'green');
});

test('R-STATE-23, R-STATE-17: an open person-action Issue is listed, holds the Tickets blocked by its asker, and keeps the Pipeline from done', () => {
  const tickets = [DEFAULT_TICKETS[0], DEFAULT_TICKETS[1], { ...DEFAULT_TICKETS[2], blocked: 'T-02' }];
  const planText = makePlan({ tickets });
  const h = hashes(planText);
  const issues = ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t)));
  const merged = (n, t) => pr(n, t, { state: 'MERGED', isDraft: false, contexts: green([reviewer('success', t, h.get(t))]), body: `Implements: ${t === 'T-01' ? 'AC-DASH-01' : t === 'T-02' ? 'AC-DASH-02' : 'AC-DASH-03'}` });
  const github = { issues: [...issues, personActionIssue(9, 'T-02')], prs: [merged(10, 'T-01'), merged(11, 'T-02')] };
  const s = run({ specText: makeSpec(), planText, github });
  assert.equal(s.state, 'blocked');
  assert.ok(s.details.some((d) => d.text === 'T-03 waiting on person action #9'), JSON.stringify(s.details));
  assert.ok(s.details.some((d) => d.kind === 'person-action' && d.issue === 9));
  assert.equal(s.next_action, 'do what Issue #9 asks, comment the result there, and close it');

  github.prs.push(merged(12, 'T-03'));
  const notDone = run({ specText: makeSpec(), planText, github });
  assert.equal(notDone.state, 'blocked', 'every Ticket merged, but a person action is open');
  github.issues[3] = personActionIssue(9, 'T-02', { state: 'CLOSED' });
  const done = run({ specText: makeSpec(), planText, github, testIndex: new Map(), prCommits: new Map() });
  assert.equal(done.state, 'done');
});

test('R-BUILD-21: once the person action is closed, the Ticket it held is ready and its detail names the Issue for the task message', () => {
  const tickets = [DEFAULT_TICKETS[0], DEFAULT_TICKETS[1], { ...DEFAULT_TICKETS[2], blocked: 'T-02' }];
  const planText = makePlan({ tickets });
  const h = hashes(planText);
  const issues = ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t)));
  const merged = (n, t) => pr(n, t, { state: 'MERGED', isDraft: false, contexts: green([reviewer('success', t, h.get(t))]) });
  const github = { issues: [...issues, personActionIssue(9, 'T-02', { state: 'CLOSED' })], prs: [merged(10, 'T-01'), merged(11, 'T-02')] };
  const s = run({ specText: makeSpec(), planText, github });
  assert.equal(s.state, 'due');
  const t03 = s.details.find((d) => d.ticket === 'T-03');
  assert.deepEqual([t03.kind, t03.person_actions], ['ready', [9]]);
  assert.equal(s.details.some((d) => d.kind === 'person-action'), false, 'a closed one is not listed as open');
});

test('R-DONE-01: no citation warning for an AC verified only by review, ci or lint (B-75)', () => {
  const planText = makePlan();
  const h = hashes(planText);
  const ok = (n, t, ac) => pr(n, t, { state: 'MERGED', isDraft: false, contexts: green([reviewer('success', t, h.get(t))]), body: `Implements: ${ac}` });
  const github = { issues: ['T-01', 'T-02', 'T-03'].map((t, i) => issue(i + 1, t, h.get(t))), prs: [ok(10, 'T-01', 'AC-DASH-01'), ok(11, 'T-02', 'AC-DASH-02'), ok(12, 'T-03', 'AC-DASH-03')] };
  const specText = makeSpec().replace('| AC-DASH-03 | Does AC-DASH-03. | e2e |', '| AC-DASH-03 | Does AC-DASH-03. | review, ci |');
  const testIndex = new Map([['AC-DASH-01', [{}]], ['AC-DASH-02', [{}]]]);
  const s = run({ specText, planText, github, testIndex, prCommits: new Map() });
  assert.deepEqual([s.state, s.next_action], ['done', 'done']);
});

test('R-DONE-01: a check run with a conclusion counts as completed, and a pending run never replaces a completed one (B-76)', () => {
  const data = { repository: { issues: { nodes: [] }, pullRequests: { nodes: [{ number: 51, state: 'MERGED', headRefName: 'ticket/T-26-x', commits: { nodes: [{ commit: { oid: 'a5a8d4d', committedDate: NOW, statusCheckRollup: { contexts: { nodes: [
    { __typename: 'CheckRun', name: 'pr-title', status: 'COMPLETED', conclusion: 'SUCCESS', startedAt: minutesAgo(9) },
    { __typename: 'CheckRun', name: 'pr-title', status: 'IN_PROGRESS', conclusion: 'SUCCESS', startedAt: minutesAgo(5) },
  ] } } } }] } }] } } };
  const [p] = normalize(data).prs;
  assert.equal(p.head.contexts.find((c) => c.name === 'pr-title').state, 'success');
  const merged = latestContexts([{ name: 'lint', state: 'success', at: minutesAgo(9) }, { name: 'lint', state: 'pending', at: minutesAgo(1) }]);
  assert.equal(merged[0].state, 'success');
});

test('R-NEXT-04: at done the Then: line names what is left for the human, not /next', () => {
  assert.equal(thenLine({ state: 'done' }), 'check the app against the Brief; nothing else is due');
  assert.equal(thenLine({ state: 'due' }, { hook: true }), 'run /next');
  assert.equal(thenLine({ state: 'gate' }), 'open a new session and run /next');
});
