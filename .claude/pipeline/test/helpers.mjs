// Fixture builders shared by the self-test suites (template-spec R-TEST-01).

import { createHash } from 'node:crypto';
import { parsePlan, deriveWaves } from '../lib/plan.mjs';
import { planTicket, pipelineHalt, reviewerStatus, personAction } from '../lib/markers.mjs';

export const NOW = '2026-12-07T12:00:00Z';
export const minutesAgo = (m) => new Date(Date.parse(NOW) - m * 60000).toISOString();
export const sha = (s) => createHash('sha256').update(s).digest('hex');
export const BRIEF = [{ path: 'specs/brief.pdf', sha256: sha('brief') }];

// ---------- fixture builders ----------

export function makeSpec({ version = '0.2', approved = '0.2', status = 'in-review', questions = '', decisions = '', acs = ['AC-DASH-01', 'AC-DASH-02', 'AC-DASH-03'], retired = '' } = {}) {
  return `---
spec: demo
version: ${version}
status: ${status}
brief:
  - path: specs/brief.pdf
    sha256: ${sha('brief')}
approval:
  approved_by: ${approved ? 'someone' : ''}
  approved_at:
  approved_version: ${approved}
open_questions: 0
---

## 5. Requirements and acceptance criteria

| ID | Criterion | Verify | Source |
|---|---|---|---|
${acs.map((id) => `| ${id} | Does ${id}. | e2e | Brief 1 |`).join('\n')}
${retired}

## 7. Open questions

${questions}

## 8. Decisions

${decisions}

## 9. Brief coverage

| Brief item | Covered by |
|---|---|
| 1 · All | ${acs.join(', ')} |

## 10. Changelog
`;
}

export const DEFAULT_TICKETS = [
  { id: 'T-01', title: 'scaffold the app', blocked: 'none', impl: ['AC-DASH-01'], areas: '`/`' },
  { id: 'T-02', title: 'add two', blocked: 'T-01', impl: ['AC-DASH-02'], areas: '`src/two/`' },
  { id: 'T-03', title: 'add three', blocked: 'T-01', impl: ['AC-DASH-03'], areas: '`src/three/`' },
];

export function entryText(t) {
  const id = t.dropped ? `~~${t.id}~~` : t.id;
  return `### ${id} · ${t.title}\n\n- **Commit:** \`feat(x)\`\n- **Blocked by:** ${t.blocked}\n- **Implements:** ${t.impl.join(', ')}\n- **Design Regions:** none\n- **Areas:** ${t.areas}\n- **Done when:**\n  - ${t.done || 'it works'}\n${t.follows ? `- **Follows:** ${t.follows}\n` : ''}${t.fixes ? `- **Fixes:** ${t.fixes}\n` : ''}\n`;
}

export function makePlan({ tickets = DEFAULT_TICKETS, version = '3', approved = '3', specVersion = '0.2', status = 'in-review', gaps = '', waves, changelog = '' } = {}) {
  const entries = tickets.map(entryText).join('');
  const parsed = parsePlan(`## 4. Tickets\n\n${entries}`);
  const w = waves ?? deriveWaves(parsed.tickets).map((x) => `- **Wave ${x.n}:** ${x.tickets.join(', ')}`).join('\n');
  return `---
plan: demo
version: ${version}
status: ${status}
spec_version: ${specVersion}
approval:
  approved_by:
  approved_at:
  approved_version: ${approved}
spec_gaps: 0
---

## 2. Architecture decisions

## 3. Build order

${w}

## 4. Tickets

${entries}
## 5. Spec gaps

${gaps}

## 6. Changelog

| Version | Date | Spec | Change |
|---|---|---|---|
${changelog}
`;
}

export const hashes = (planText) => new Map(parsePlan(planText).tickets.map((t) => [t.id, t.hash]));

export function issue(n, ticket, hash, { state = 'OPEN', stateReason = null, labels = ['pipeline:ticket'], comments = [] } = {}) {
  return { number: n, title: `${ticket}: x`, state, stateReason, body: planTicket.format({ ticket, planVersion: '3', hash }) + '\nbody', labels, comments, marker: { ticket, planVersion: '3', hash } };
}

export function pr(n, ticket, { state = 'OPEN', isDraft = true, labels = [], comments = [], reviews = [], headDate = minutesAgo(5), contexts = [], mergeable = 'MERGEABLE', body = '' } = {}) {
  return { number: n, title: `feat(x): y (${ticket})`, state, isDraft, headRefName: `ticket/${ticket}-slug`, mergeable, body, url: `https://x/pull/${n}`, labels, comments, reviews, head: { oid: `${n}`.padEnd(40, '0'), date: headDate, contexts } };
}

export const green = (extra = []) => ['lint', 'test', 'build', 'e2e', 'ac-trace', 'pr-title'].map((name) => ({ name, state: 'success', description: '' })).concat(extra);
export const reviewer = (state, ticket, hash, round = 1) => ({ name: 'pipeline/reviewer', state, description: reviewerStatus.format({ ticket, round, hash }) });
export const haltComment = (ticket, kind, at) => ({ body: pipelineHalt.format({ ticket, kind }) + '\nwhat happened', createdAt: at, url: `https://x/halt/${ticket}` });


/** main's recent commits for github.main (newest first): each [sha, contexts]. */
export const mainOf = (...commits) => ({ branch: 'main', commits: commits.map(([oid, contexts]) => ({ oid: oid.padEnd(40, '0'), date: NOW, contexts })) });
export const redCi = (job = 'e2e') => green().map((c) => (c.name === job ? { ...c, state: 'failure' } : c));
export const runningCi = () => green().map((c) => (c.name === 'e2e' ? { ...c, state: 'pending' } : c));

/** A person-action Issue (§6.5) asked by `ticket`. */
export function personActionIssue(n, ticket, { state = 'OPEN' } = {}) {
  return { number: n, title: `${ticket}: needs from you: create the hosting service`, state, stateReason: null, body: `${personAction.format({ ticket })}\nCreate it.`, labels: ['pipeline:person-action'], comments: [], marker: null };
}
