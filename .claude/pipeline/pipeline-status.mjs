#!/usr/bin/env node
// pipeline-status: where the Pipeline stands and what happens next.
//   node .claude/pipeline/pipeline-status.mjs           human block
//   node .claude/pipeline/pipeline-status.mjs --json    JSON for /next and the Stage skills (§6.3)
//   node .claude/pipeline/pipeline-status.mjs --hook    human block for the SessionStart hook
//   node .claude/pipeline/pipeline-status.mjs --brief   the Brief files and their sha256, for the Spec's front matter
// Options: --mine T-03,T-04 (Tickets this /build started), --root <dir>.

import { parseArgs } from 'node:util';
import { join } from 'node:path';
import { projectRoot, githubRepo, briefFiles, readText, documentTime, worktrees, testNameIndex } from './lib/local.mjs';
import { fetchRepoState, fetchPrCommitMessages } from './lib/github.mjs';
import { computeState, needsDoneData, thenLine } from './lib/state.mjs';

const { values } = parseArgs({
  options: {
    json: { type: 'boolean', default: false },
    hook: { type: 'boolean', default: false },
    brief: { type: 'boolean', default: false },
    mine: { type: 'string', default: '' },
    root: { type: 'string' },
  },
});

const root = values.root || projectRoot();

// --brief: exactly the paths and hashes the R-STATE-06 check compares, with no GitHub call.
if (values.brief) {
  process.stdout.write(JSON.stringify({ brief: briefFiles(root) }, null, 2) + '\n');
  process.exit(0);
}
const hook = values.hook;
const timeoutMs = hook ? 15000 : 60000; // the hook itself has a 20 s timeout (R-STATE-18)

const specText = readText(join(root, 'specs', 'spec.md'));
const planText = readText(join(root, 'specs', 'plan.md'));
const repo = githubRepo(root);

let github = null;
let githubError = null;
if (planText) {
  if (!repo) githubError = 'no github.com origin remote';
  else {
    const r = fetchRepoState(repo, { timeoutMs });
    if (r.ok) github = { issues: r.issues, prs: r.prs, main: r.main };
    else githubError = r.error;
  }
}

const input = {
  briefFiles: briefFiles(root),
  specText,
  planText,
  planTime: documentTime(root, 'specs/plan.md'),
  github,
  githubError,
  worktrees: worktrees(root),
  mine: values.mine.split(',').map((s) => s.trim()).filter(Boolean),
  now: new Date().toISOString(),
  maxTickets: Number(process.env.PIPELINE_MAX_TICKETS || 3),
  templateVersion: (readText(join(root, '.claude', 'pipeline', 'VERSION')) || '').trim(),
};

let state = computeState(input);
if (needsDoneData(state, input) && github) {
  input.testIndex = testNameIndex(root);
  input.prCommits = new Map();
  for (const pr of github.prs.filter((p) => p.state === 'MERGED' && p.headRefName?.startsWith('ticket/'))) {
    const r = fetchPrCommitMessages(repo, pr.number, { timeoutMs });
    if (r.ok) input.prCommits.set(pr.number, r.messages);
  }
  state = computeState(input);
}

if (values.json) {
  process.stdout.write(JSON.stringify(state, null, 2) + '\n');
} else {
  const out = [];
  if (hook && githubError && planText) out.push('(offline: GitHub not reached, local files only)');
  out.push(`Stage: ${state.stage}   State: ${state.state}`);
  out.push(`Next: ${state.next_action}`);
  out.push(`Then: ${thenLine(state, { hook })}`);
  for (const d of state.details) out.push(`  - ${d.text}`);
  process.stdout.write(out.join('\n') + '\n');
}
