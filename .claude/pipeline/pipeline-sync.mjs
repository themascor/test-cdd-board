#!/usr/bin/env node
// pipeline-sync: publish the approved Plan as GitHub Issues (template-spec §5.5 SYNC).
//   node .claude/pipeline/pipeline-sync.mjs            sync, print what was done (JSON)
//   node .claude/pipeline/pipeline-sync.mjs --dry-run  print what would be done
// The first step of /build. Does nothing unless the Plan is approved and current, and is
// safe to re-run. Exit 1: refused. Exit 2: GitHub or git failed.

import { parseArgs } from 'node:util';
import { join } from 'node:path';
import { projectRoot, githubRepo, readText, git, documentTime } from './lib/local.mjs';
import { fetchRepoState, gh } from './lib/github.mjs';
import { parseSpec, specApproved } from './lib/spec.mjs';
import { parsePlan, planApproved } from './lib/plan.mjs';
import { parseFrontMatter } from './lib/frontmatter.mjs';
import { runCli, printJson, refuse, envError } from './lib/cli.mjs';
import { syncActions, applySync } from './lib/sync.mjs';
import { removeWorktree } from './lib/worktree.mjs';

/** The newest commit whose specs/plan.md has front matter `version: <version>`. */
function planCommitFor(root, version) {
  const log = git(['log', '--format=%H', '--', 'specs/plan.md'], root);
  for (const sha of (log || '').split('\n').filter(Boolean)) {
    const text = git(['show', `${sha}:specs/plan.md`], root);
    if (text && String(parseFrontMatter(text).data.version) === String(version)) return sha;
  }
  return null;
}

await runCli('pipeline-sync', async () => {
  const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false }, root: { type: 'string' } } });
  const root = values.root || projectRoot();
  const specText = readText(join(root, 'specs', 'spec.md'));
  const planText = readText(join(root, 'specs', 'plan.md'));
  const spec = specText ? parseSpec(specText) : null;
  const plan = planText ? parsePlan(planText) : null;
  if (!spec || !specApproved(spec) || !plan || !planApproved(plan, spec.version)) {
    throw refuse('nothing synced: the Plan is not approved and current (R-SYNC-01)');
  }
  if (git(['status', '--porcelain', '--', 'specs/plan.md'], root)) throw refuse('specs/plan.md has uncommitted changes: commit the Plan first');
  const planCommit = git(['log', '-1', '--format=%H', '--', 'specs/plan.md'], root);
  if (!planCommit) throw refuse('specs/plan.md is not committed');
  if (git(['merge-base', '--is-ancestor', planCommit, 'origin/main'], root) === null) throw refuse('the Plan commit is not on origin/main: push it first');

  const repo = githubRepo(root);
  if (!repo) throw envError('no github.com origin remote');
  const state = fetchRepoState(repo, { timeoutMs: 60000 });
  if (!state.ok) throw envError(`GitHub not reached: ${state.error}`);

  const actions = syncActions({ plan, state, planTime: documentTime(root, 'specs/plan.md') });
  if (values['dry-run']) { printJson({ plan_version: plan.version, dry_run: true, actions }); return; }

  const base = `https://github.com/${repo.owner}/${repo.name}`;
  const links = {
    plan: `${base}/blob/${planCommit}/specs/plan.md`,
    compare(oldVersion) {
      const old = planCommitFor(root, oldVersion);
      return old && old !== planCommit ? `${base}/compare/${old.slice(0, 12)}...${planCommit.slice(0, 12)}` : `${base}/blob/${planCommit}/specs/plan.md`;
    },
  };
  const done = await applySync({ actions, plan, specVersion: spec.version, state, repo, ghRun: gh, links, pruneWorktree: (t) => removeWorktree(root, t) });
  printJson({ plan_version: plan.version, actions: done });
});
