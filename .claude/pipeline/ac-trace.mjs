#!/usr/bin/env node
// ac-trace: the CI check that every AC a PR implements is cited by a test name, when
// its Verify includes unit, e2e, visual or token (template-spec §6.9).
//   node .claude/pipeline/ac-trace.mjs                    in CI: reads the PR's current body
//                                                         through the API (GH_TOKEN), never the
//                                                         event payload, so a re-run sees a
//                                                         body completed after the push (B-67)
//   node .claude/pipeline/ac-trace.mjs --body-file <f>    locally, on a PR body
// On a push to main it succeeds without checking (reading RT-05). Exit 1 on failure.

import { parseArgs } from 'node:util';
import { join } from 'node:path';
import { readFileSync, appendFileSync } from 'node:fs';
import { readText, testNameIndex } from './lib/local.mjs';
import { parseSpec } from './lib/spec.mjs';
import { runCli, refuse, envError } from './lib/cli.mjs';
import { gh } from './lib/github.mjs';
import { acTrace, acTraceReport } from './lib/actrace.mjs';

await runCli('ac-trace', async () => {
  const { values } = parseArgs({ options: { 'body-file': { type: 'string' }, root: { type: 'string', default: process.cwd() } } });
  const root = values.root;
  let body;
  if (values['body-file']) body = readFileSync(values['body-file'], 'utf8');
  else if (process.env.GITHUB_EVENT_NAME === 'push') {
    process.stdout.write('ac-trace: push to main, no PR body to check (RT-05)\n');
    return;
  } else if (process.env.GITHUB_EVENT_PATH) {
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
    const number = event.pull_request?.number;
    const repo = process.env.GITHUB_REPOSITORY;
    if (!number || !repo) throw refuse('the event names no PR, or GITHUB_REPOSITORY is unset');
    const r = gh(['api', `repos/${repo}/pulls/${number}`], { timeoutMs: 30000 });
    if (!r.ok) throw envError(`can't read PR #${number}'s body through the API (${r.error}); the job needs GH_TOKEN and pull-requests: read`);
    body = JSON.parse(r.stdout).body ?? '';
  } else throw refuse('give --body-file <PR body>, or run in GitHub Actions');

  const specText = readText(join(root, 'specs', 'spec.md'));
  if (!specText) throw refuse('no specs/spec.md');
  const result = acTrace({ body, spec: parseSpec(specText), index: testNameIndex(root) });
  const report = acTraceReport(result);
  process.stdout.write(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  if (!result.ok) process.exit(1);
});
