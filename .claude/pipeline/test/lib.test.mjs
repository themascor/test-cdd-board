import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { parseFrontMatter, approvalMatches } from '../lib/frontmatter.mjs';
import { cells, tableRows, section } from '../lib/markdown.mjs';
import { parseSpec, openQuestions, specApproved, specExitProblems, liveAcs, retiredAcIds, agentDecisions, parseVerify } from '../lib/spec.mjs';
import { parsePlan, deriveWaves, findCycle, wavesMatch, planApproved, openGaps, entryHash, liveTickets } from '../lib/plan.mjs';
import * as markers from '../lib/markers.mjs';
import { latestCodeRun, mirrorVerdict, EDITED_RUN_PREFIX } from '../lib/ci-mirror.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => readFileSync(join(here, 'fixtures', name), 'utf8');

// A minimal Spec that passes the /spec exit check, varied per test.
function specText({ version = '0.2', approved = '', status = 'in-review', questions = '', decisions = '', acs = '', coverage = '| 1 · Dashboard | AC-DASH-01 |' } = {}) {
  return `---
spec: demo
version: ${version}
status: ${status}            # draft | in-review | approved | amended
brief:
  - path: specs/brief.pdf
    sha256: ${'a'.repeat(64)}
approval:
  approved_by: ${approved ? 'someone' : ''}
  approved_at: ${approved ? '2026-12-07' : ''}
  approved_version: ${approved}
open_questions: 0
---

# Spec: Demo

## 5. Requirements and acceptance criteria

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-DASH-01 | Route \`/dashboard\` is the default route. | unit, review | Brief A |
${acs}
## 7. Open questions

${questions}
## 8. Decisions

${decisions}
## 9. Brief coverage

| Brief item | Covered by |
|---|---|
${coverage}

## 10. Changelog
`;
}

test('frontmatter: scalars stay strings, maps and lists of maps parse, comments drop', () => {
  const { data, body } = parseFrontMatter(specText({ version: '0.10' }));
  assert.equal(data.version, '0.10');
  assert.equal(data.status, 'in-review');
  assert.deepEqual(data.brief, [{ path: 'specs/brief.pdf', sha256: 'a'.repeat(64) }]);
  assert.deepEqual(data.approval, { approved_by: '', approved_at: '', approved_version: '' });
  assert.match(body, /^\n# Spec: Demo/);
});

test('frontmatter: a document without front matter has empty data', () => {
  const r = parseFrontMatter('# Just a heading\n');
  assert.equal(r.hasFrontMatter, false);
  assert.deepEqual(r.data, {});
});

test('markdown: table cells honour escaped pipes', () => {
  assert.deepEqual(cells('| a | `x\\|y` | c |'), ['a', '`x|y`', 'c']);
  assert.equal(tableRows('| h | h |\n|---|---|\n| 1 | 2 |\n').length, 1);
  assert.equal(section('## 1. One\nA\n## 2. Two\nB\n', 'one').trim(), 'A');
});

test('R-STATE-07: open questions are counted from Q-NN headings, never the front matter', () => {
  const s = parseSpec(specText({
    questions: '### Q-01: Font · `open`\nOptions.\n**Answer:** use Inter\n\n### Q-02: Tabs · `resolved` → DEC-01\n**Answer:** A\n',
  }));
  assert.equal(s.data.open_questions, '0');
  assert.deepEqual(openQuestions(s).map((q) => q.id), ['Q-01']);
  assert.equal(s.questions[0].answer, 'use Inter', 'a filled Answer line still counts as open until folded in');
});

test('R-STATE-08: the /spec exit check passes a complete Spec and names each problem', () => {
  assert.deepEqual(specExitProblems(parseSpec(specText())), []);
  const bad = parseSpec(specText({
    status: 'draft',
    acs: '| AC-DASH-02 | No verify given. | | |\n',
    coverage: '| 1 · Dashboard | AC-DASH-01 |\n| 2 · Hosting | |',
  }));
  const problems = specExitProblems(bad);
  assert.ok(problems.includes('AC-DASH-02 has no Verify'));
  assert.ok(problems.includes('AC-DASH-02 has no Source'));
  assert.ok(problems.includes('empty Brief coverage row: 2 · Hosting'));
  assert.ok(problems.some((p) => p.startsWith('status is draft')));
});

test('R-STATE-08: the example Spec fails the exit check on hashes, open questions and status', () => {
  const problems = specExitProblems(parseSpec(fixture('spec.example.md')));
  assert.equal(problems.filter((p) => p.startsWith('no sha256')).length, 3);
  assert.ok(problems.includes('3 open questions'));
});

test('R-STATE-09: the Spec Gate needs approved_version == version and no open question', () => {
  assert.equal(specApproved(parseSpec(specText({ approved: '0.2' }))), true);
  assert.equal(specApproved(parseSpec(specText({ approved: '0.1' }))), false, 'a stale approval');
  assert.equal(specApproved(parseSpec(specText({ approved: '' }))), false);
  assert.equal(specApproved(parseSpec(specText({ approved: '0.2', questions: '### Q-01: X · `open`\n' }))), false);
});

test('R-SPEC-12: dropped and superseded ACs are retired, live ACs remain', () => {
  const s = parseSpec(specText({
    acs: '| ~~AC-DASH-02~~ | ~~Old.~~ Dropped in v0.2. | | |\n| ~~AC-DASH-03~~ | ~~Old meaning.~~ superseded by AC-DASH-04 | | |\n| AC-DASH-04 | New meaning. | e2e | Brief 1 |\n',
  }));
  assert.deepEqual(liveAcs(s).map((a) => a.id), ['AC-DASH-01', 'AC-DASH-04']);
  assert.deepEqual(retiredAcIds(s), ['AC-DASH-02', 'AC-DASH-03']);
  assert.equal(s.acs.find((a) => a.id === 'AC-DASH-03').supersededBy, 'AC-DASH-04');
  assert.equal(s.acs.find((a) => a.id === 'AC-DASH-02').dropped, true);
});

test('R-SPEC-06: agent-made Decisions are found by their origin', () => {
  const s = parseSpec(specText({
    decisions: '- **DEC-01** (from Q-05 (answered)): Translate.\n- **DEC-02** (agent: obvious typo): Fix "Meduim".\n- ~~**DEC-03** (agent: x): Old.~~ superseded by DEC-04\n',
  }));
  assert.deepEqual(agentDecisions(s).map((d) => d.id), ['DEC-02']);
  assert.equal(s.decisions[2].supersededBy, 'DEC-04');
});

test('parseVerify keeps known kinds and drops notes', () => {
  assert.deepEqual(parseVerify('e2e (axe), review'), ['e2e', 'review']);
  assert.deepEqual(parseVerify(''), []);
});

test('R-STATE-10: the example Plan parses its Tickets, keys and written waves', () => {
  const p = parsePlan(fixture('plan.example.md'));
  assert.equal(p.version, '2');
  assert.equal(p.specVersion, '0.4');
  assert.deepEqual(p.tickets.map((t) => t.id), ['T-01', 'T-02', 'T-03', 'T-04', 'T-09']);
  const t04 = p.tickets.find((t) => t.id === 'T-04');
  assert.equal(t04.title, 'show the work queue with tabs');
  assert.equal(t04.commit, 'feat(dashboard)');
  assert.deepEqual(t04.blockedBy, ['T-02', 'T-03']);
  assert.deepEqual(t04.implements, ['AC-DASH-04', 'AC-DASH-05']);
  assert.deepEqual(t04.designRegions, ['D-DASH.work-queue']);
  assert.ok('Standard scaffold' in p.tickets[0].keys);
  assert.equal(p.waves.length, 5);
  assert.deepEqual(openGaps(p), []);
  assert.equal(p.ads.length, 5);
});

const planText = (entries, waves) => `---
plan: demo
version: 3
status: in-review
spec_version: 0.2
approval:
  approved_by:
  approved_at:
  approved_version: 3
spec_gaps: 0
---

## 3. Build order

${waves}

## 4. Tickets

${entries}
## 5. Spec gaps

## 6. Changelog
`;

const entry = (id, title, blocked, extra = '') =>
  `### ${id} · ${title}\n\n- **Commit:** \`feat(x)\`\n- **Blocked by:** ${blocked}\n- **Implements:** AC-DASH-01\n- **Design Regions:** none\n- **Areas:** \`src/${id}/\`\n- **Done when:**\n  - it works\n${extra}\n`;

test('R-STATE-10: waves are re-derived from Blocked by and compared with the written list', () => {
  const p = parsePlan(planText(
    entry('T-01', 'scaffold', 'none') + entry('T-02', 'two', 'T-01') + entry('T-03', 'three', 'T-01') + entry('T-04', 'four', 'T-02, T-03'),
    '- **Wave 1:** T-01\n- **Wave 2:** T-02, T-03\n- **Wave 3:** T-04',
  ));
  const derived = deriveWaves(p.tickets);
  assert.deepEqual(derived, [{ n: 1, tickets: ['T-01'] }, { n: 2, tickets: ['T-02', 'T-03'] }, { n: 3, tickets: ['T-04'] }]);
  assert.equal(wavesMatch(p.waves, derived), true);
  assert.equal(wavesMatch([{ n: 1, tickets: ['T-01', 'T-02'] }], derived), false);
});

test('R-STATE-10: a Blocked by cycle is found', () => {
  const p = parsePlan(planText(entry('T-01', 'a', 'none') + entry('T-02', 'b', 'T-03') + entry('T-03', 'c', 'T-02'), ''));
  const cycle = findCycle(p.tickets);
  assert.ok(cycle && cycle.includes('T-02') && cycle.includes('T-03'));
  assert.equal(findCycle(parsePlan(planText(entry('T-01', 'a', 'none'), '')).tickets), null);
});

test('R-PLAN-09: dropped Tickets are struck through and left out of live work', () => {
  const p = parsePlan(planText(entry('T-01', 'a', 'none') + entry('~~T-02~~', '~~gone~~', 'T-01'), ''));
  assert.equal(p.tickets[1].dropped, true);
  assert.equal(p.tickets[1].title, 'gone');
  assert.deepEqual(liveTickets(p).map((t) => t.id), ['T-01']);
});

test('R-STATE-09: the Plan Gate needs a matching approval and a current spec_version', () => {
  const p = parsePlan(planText(entry('T-01', 'a', 'none'), ''));
  assert.equal(planApproved(p, '0.2'), true);
  assert.equal(planApproved(p, '0.3'), false, 'the Spec moved on: the Plan is stale');
});

test('R-SYNC-03: the entry hash covers the heading and keys only, and changes with them', () => {
  const base = entry('T-01', 'a', 'none');
  const h1 = parsePlan(planText(base, '')).tickets[0].hash;
  const h2 = parsePlan(planText(base + '\n> A prose note under the entry.\n', '')).tickets[0].hash;
  const h3 = parsePlan(planText(base.replace('it works', 'it works well'), '')).tickets[0].hash;
  const h4 = parsePlan(planText(base.replace('`feat(x)`', '`feat(x)`   '), '')).tickets[0].hash;
  assert.match(h1, /^[0-9a-f]{12}$/);
  assert.equal(h1, h2, 'prose outside the key list is not hashed');
  assert.notEqual(h1, h3, 'a changed key changes the hash');
  assert.equal(h1, h4, 'trailing whitespace is ignored');
  assert.equal(entryHash('### T-01 · a', []), entryHash('### T-01 · a   ', []));
});

test('R-REVIEW-03: every marker formats and parses back', () => {
  const cases = [
    [markers.planTicket, { ticket: 'T-04', planVersion: '2', hash: '0123456789ab' }],
    [markers.planSync, { ticket: 'T-09', planVersion: '3' }],
    [markers.pipelineReview, { ticket: 'T-03', round: 2 }],
    [markers.pipelineHalt, { ticket: 'T-05', kind: 'review-limit' }],
    [markers.pipelineAdopt, { ticket: 'T-07' }],
    [markers.reviewerStatus, { ticket: 'T-03', round: 1, hash: 'abcdefabcdef' }],
    [markers.reviewerSection, { round: 3, url: 'https://github.com/o/r/pull/4#issuecomment-1' }],
    [markers.agentTrailer, { agent: 'implementer', ticket: 'T-11' }],
  ];
  for (const [m, value] of cases) {
    // A status description is a whole string; markers are found inside longer text.
    const text = m === markers.reviewerStatus ? m.format(value) : `before\n${m.format(value)}\nafter`;
    assert.deepEqual(m.parse(text), value);
  }
});

test('R-BUILD-12: halt kinds are the six agent kinds plus review-limit and no-report', () => {
  assert.deepEqual(markers.HALT_KINDS, ['spec', 'plan', 'conflict', 'ci', 'env', 'stuck', 'review-limit', 'no-report']);
  assert.throws(() => markers.pipelineHalt.format({ ticket: 'T-01', kind: 'oops' }));
  assert.equal(markers.pipelineHalt.parse('<!-- pipeline-halt: T-01 kind: oops -->'), null);
});

test('R-AGENT-08: report block first lines are recognised', () => {
  const builder = 'Ticket: T-04 · PR: #12 · Result: blocked\nImplements: AC-DASH-04\nBlocked on: ci: e2e red on runner';
  assert.deepEqual(markers.reportLine.builder.exec(builder).slice(1), ['T-04', '12', 'blocked']);
  assert.deepEqual(markers.reportLine.blockedOn.exec(builder).slice(1), ['ci', 'e2e red on runner']);
  assert.ok(markers.reportLine.reviewer.test('Skills: a, b\nTicket: T-04 · PR: #12 · Verdict: pass\nReview: https://x'));
  assert.equal(markers.reportLine.builder.test('Ticket: T-04 PR #12 done'), false);
});

test('R-GIT-12: the trailer is recognised only for the two building agents', () => {
  assert.equal(markers.agentTrailer.parse('feat: x\n\nPipeline-Agent: reviewer T-01'), null);
  assert.equal(markers.agentTrailer.parse('feat: x'), null);
});

test('frontmatter: approvalMatches compares as strings', () => {
  assert.equal(approvalMatches({ version: '0.10', approval: { approved_version: '0.1' } }), false);
  assert.equal(approvalMatches({ version: '3', approval: { approved_version: '3' } }), true);
});

test('R-TEST-03: every script and hook (visual-check\'s scripts included) imports only node: built-ins and its own files, with no package.json', async () => {
  const { readdirSync, readFileSync, existsSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const claude = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const files = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.mjs')) files.push(f); } };
  walk(join(claude, 'pipeline'));
  walk(join(claude, 'hooks'));
  walk(join(claude, 'skills', 'visual-check', 'scripts'));
  for (const f of files) {
    for (const m of readFileSync(f, 'utf8').matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm)) {
      const spec = m[1] || m[2];
      assert.ok(spec.startsWith('node:') || spec.startsWith('.'), `${f} imports ${spec}`);
    }
  }
  assert.ok(files.length > 10);
  assert.ok(files.some((f) => f.endsWith('render-tiles.mjs')));
  for (const d of ['pipeline', 'hooks', join('skills', 'visual-check')]) assert.equal(existsSync(join(claude, d, 'package.json')), false, d);
});

test('R-DOC-13: VERSION holds the template version 1.0.0', async () => {
  const { readFileSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  assert.equal(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'VERSION'), 'utf8').trim(), '1.0.0');
});

test('R-STATE-15, R-DONE-01: a skipped check run (CI on an edited PR body) never hides a real result', async () => {
  const { normalize } = await import('../lib/github.mjs');
  const run = (name, conclusion, startedAt) => ({ __typename: 'CheckRun', name, status: 'COMPLETED', conclusion, startedAt });
  const data = { repository: { issues: { nodes: [] }, pullRequests: { nodes: [{
    number: 18, isDraft: true, headRefName: 'ticket/T-01-scaffold', mergeable: 'MERGEABLE', body: '', comments: { nodes: [] },
    commits: { nodes: [{ commit: { oid: 'abc', committedDate: '2026-12-07T16:55:00Z', statusCheckRollup: { contexts: { nodes: [
      run('lint', 'FAILURE', '2026-12-07T16:55:28Z'),
      run('lint', 'SKIPPED', '2026-12-07T16:57:09Z'),
      run('e2e', 'SKIPPED', '2026-12-07T16:55:00Z'),
      run('e2e', 'SUCCESS', '2026-12-07T16:55:28Z'),
      run('ac-trace', 'FAILURE', '2026-12-07T16:55:28Z'),
      run('ac-trace', 'SUCCESS', '2026-12-07T16:57:11Z'),
      run('build', 'SKIPPED', '2026-12-07T16:57:17Z'),
    ] } } } }] },
  }] } } };
  const pr = normalize(data).prs[0];
  const byName = Object.fromEntries((pr.head?.contexts || []).map((c) => [c.name, c.state]));
  assert.equal(byName.lint, 'failure', 'a later skip keeps the red lint');
  assert.equal(byName.e2e, 'success', 'an earlier skip is replaced by the real run');
  assert.equal(byName['ac-trace'], 'success', 'a re-run that really ran still replaces the older result');
  assert.equal(byName.build, 'success', 'a job that was only ever skipped still counts as skipped (success)');
});

// ---------- ci.yml and the edited run's mirror (§6.9, B-66, B-67) ----------

test('R-KIT-09: an edited run\'s code job reports the same job of the latest code run on the head (B-66)', () => {
  const run = (id, n, extra = {}) => ({ id, run_number: n, head_sha: 'abc1234def', workflow_id: 9, event: 'pull_request', display_title: 'feat(x): y (T-02)', created_at: `2026-12-08T10:0${n}:00Z`, status: 'completed', conclusion: 'success', html_url: `https://github.com/o/r/actions/runs/${id}`, ...extra });
  const runs = [run(1, 1), run(2, 2), run(3, 3, { display_title: `${EDITED_RUN_PREFIX}feat(x): y (T-02)` }), run(4, 4, { workflow_id: 8 }), run(5, 5, { head_sha: 'other' }), run(6, 6)];
  assert.equal(latestCodeRun(runs, { sha: 'abc1234def', workflowId: 9, currentRunId: 6 }).id, 2, 'not itself, an edited run, another workflow or another head');
  assert.equal(latestCodeRun([], { sha: 'abc1234def', workflowId: 9, currentRunId: 6 }), null);
  const job = (name, status, conclusion) => ({ name, status, conclusion });
  const done = run(2, 2);
  assert.equal(mirrorVerdict(done, [job('lint', 'completed', 'success')], 'lint', 'abc1234def').state, 'pass');
  assert.match(mirrorVerdict(done, [job('lint', 'completed', 'failure')], 'lint', 'abc1234def').message, /lint failure on abc1234 in code run #2/);
  assert.equal(mirrorVerdict(done, [job('lint', 'completed', 'failure')], 'lint', 'abc1234def').state, 'fail');
  assert.equal(mirrorVerdict(run(2, 2, { status: 'in_progress' }), [job('e2e', 'in_progress', null)], 'e2e', 'abc1234def').state, 'wait');
  assert.equal(mirrorVerdict(run(2, 2, { status: 'queued' }), [], 'e2e', 'abc1234def').state, 'wait');
  assert.match(mirrorVerdict(run(2, 2, { conclusion: 'cancelled' }), [], 'build', 'abc1234def').message, /cancelled\): re-run it or push/);
  assert.match(mirrorVerdict(done, [job('test', 'completed', 'cancelled')], 'test', 'abc1234def').message, /re-run it or push/);
  assert.match(mirrorVerdict(null, [], 'lint', 'abc1234def').message, /no code run on abc1234/);
});

test('R-KIT-09: ci.yml mirrors every code job in an edited run, names edited runs, and gives ac-trace the token (B-66, B-67)', () => {
  const yml = readFileSync(join(here, '..', '..', 'stack', 'angular', 'scaffold', '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(yml, new RegExp(`\\nrun-name: "\\$\\{\\{ .*format\\('${EDITED_RUN_PREFIX}\\{0\\}'.*\\|\\| github.event.head_commit.message \\}\\}"\\n`), 'quoted, and never empty');
  assert.match(yml, /types: \[opened, edited, synchronize, reopened\]/);
  assert.doesNotMatch(yml, /ready_for_review/);
  for (const name of ['lint', 'test', 'build', 'e2e']) {
    const job = yml.slice(yml.indexOf(`\n  ${name}:\n`), yml.indexOf('\n\n  ', yml.indexOf(`\n  ${name}:\n`) + 3));
    assert.match(job, new RegExp(`if: github.event.action == 'edited'[\\s\\S]*run: node .claude/pipeline/lib/ci-mirror.mjs ${name}\\n`), name);
    const steps = job.split('\n      - ').slice(3);
    assert.ok(steps.length > 1 && steps.every((st) => /if: (\$\{\{ )?github.event.action != 'edited'/.test(st)), `${name}: every other step skips in an edited run`);
  }
  assert.match(yml, /image: \$\{\{ github.event.action != 'edited' && 'mcr.microsoft.com\/playwright:v[\d.]+-noble' \|\| '' \}\}/);
  assert.match(yml, /actions: read/);
  assert.match(yml, /pull-requests: read/);
  assert.match(yml, /run: node .claude\/pipeline\/ac-trace.mjs\n\s+env:\n\s+GH_TOKEN: \$\{\{ github.token \}\}/);
});
