#!/usr/bin/env node
// The code jobs of an `edited` CI run (template-spec §6.9, B-66). A PR title or body
// change starts a run that checks ac-trace and pr-title again but doesn't test the code
// again. Each code job (lint, test, build, e2e) of that run instead reports the result of
// the same job in the latest code run on the same head commit, waiting while it is still
// going, so the PR's check list never shows a code job skipped at the PR Gate.
//   node .claude/pipeline/lib/ci-mirror.mjs <job>
// In GitHub Actions, with GH_TOKEN (actions: read), GITHUB_REPOSITORY, GITHUB_RUN_ID and
// HEAD_SHA (the PR's head commit) set. Exit 0 when that job passed there, 1 otherwise.

import { gh } from './github.mjs';
import { isMain } from './hookio.mjs';

/** The run-name prefix ci.yml gives an `edited` run, so this never mirrors a mirror. */
export const EDITED_RUN_PREFIX = 'PR text edited: ';

const POLL_SECONDS = 20;
const NO_RUN_GRACE_SECONDS = 120;
const MAX_WAIT_SECONDS = 60 * 60;

/** The latest code run of this workflow on `sha`, other than this run; null when none. */
export function latestCodeRun(runs, { sha, workflowId, currentRunId }) {
  return runs
    .filter((r) => r.head_sha === sha && r.workflow_id === workflowId && r.id !== currentRunId
      && r.event === 'pull_request' && !String(r.display_title || '').startsWith(EDITED_RUN_PREFIX))
    .sort((a, b) => (b.run_number - a.run_number) || (Date.parse(b.created_at) - Date.parse(a.created_at)))[0] ?? null;
}

/**
 * What the mirror reports for job `name`, given the code run and its jobs:
 * {state: 'wait'|'pass'|'fail', message}.
 */
export function mirrorVerdict(run, jobs, name, sha) {
  const sha7 = String(sha).slice(0, 7);
  if (!run) return { state: 'fail', message: `no code run on ${sha7} to report ${name} from: push a commit, or re-run the PR's last code run` };
  const where = `code run #${run.run_number} (${run.html_url})`;
  const job = jobs.find((j) => j.name === name);
  if (!job || job.status !== 'completed') {
    if (run.status === 'completed') return { state: 'fail', message: `${where} has no finished ${name} job${run.conclusion === 'cancelled' ? ' (it was cancelled)' : ''}: re-run it or push` };
    return { state: 'wait', message: `waiting for ${name} in ${where}` };
  }
  if (job.conclusion === 'success') return { state: 'pass', message: `${name} passed on ${sha7} in ${where}` };
  if (job.conclusion === 'cancelled' || job.conclusion === 'skipped') return { state: 'fail', message: `${name} was ${job.conclusion} in ${where}: re-run it or push` };
  return { state: 'fail', message: `${name} ${job.conclusion} on ${sha7} in ${where}: fix it and push` };
}

function api(path) {
  const r = gh(['api', path], { timeoutMs: 30000 });
  if (!r.ok) throw new Error(`gh api ${path}: ${r.error}`);
  return JSON.parse(r.stdout);
}

const sleep = (s) => new Promise((resolve) => setTimeout(resolve, s * 1000));

async function main() {
  const name = process.argv[2];
  const { GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: runId, HEAD_SHA: sha } = process.env;
  if (!name || !repo || !runId || !sha) {
    console.log('::error::usage: ci-mirror.mjs <job>, with GITHUB_REPOSITORY, GITHUB_RUN_ID, HEAD_SHA and GH_TOKEN set');
    process.exit(1);
  }
  const current = api(`repos/${repo}/actions/runs/${runId}`);
  const started = Date.now();
  let last = '';
  for (;;) {
    const runs = api(`repos/${repo}/actions/runs?head_sha=${sha}&event=pull_request&per_page=100`).workflow_runs || [];
    const run = latestCodeRun(runs, { sha, workflowId: current.workflow_id, currentRunId: current.id });
    const waited = (Date.now() - started) / 1000;
    let verdict;
    if (!run && waited < NO_RUN_GRACE_SECONDS) verdict = { state: 'wait', message: `waiting for a code run on ${sha.slice(0, 7)} to appear` };
    else verdict = mirrorVerdict(run, run ? api(`repos/${repo}/actions/runs/${run.id}/jobs?per_page=100`).jobs || [] : [], name, sha);
    if (verdict.state === 'wait' && waited > MAX_WAIT_SECONDS) verdict = { state: 'fail', message: `${verdict.message}, for over ${MAX_WAIT_SECONDS / 60} minutes: re-run this job later` };
    if (verdict.state === 'pass') { console.log(verdict.message); return; }
    if (verdict.state === 'fail') { console.log(`::error::${verdict.message}`); process.exit(1); }
    if (verdict.message !== last) console.log(verdict.message);
    last = verdict.message;
    await sleep(POLL_SECONDS);
  }
}

if (isMain(import.meta.url)) {
  main().catch((e) => { console.log(`::error::ci-mirror: ${e.message}`); process.exit(1); });
}
