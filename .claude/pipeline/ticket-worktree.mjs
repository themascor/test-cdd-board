#!/usr/bin/env node
// ticket-worktree: the only maker of Ticket worktrees (template-spec R-GIT-08).
//   node .claude/pipeline/ticket-worktree.mjs T-NN     create or reuse .claude/worktrees/T-NN/
//   node .claude/pipeline/ticket-worktree.mjs --prune  remove worktrees of merged or closed PRs
//   node .claude/pipeline/ticket-worktree.mjs --stop-servers T-NN  stop what listens on its two ports
// Prints JSON. Exit 2 means an `env` failure: /build halts the Ticket as `env` and
// quotes the message. Exit 1 is a usage error or refusal.

import { parseArgs } from 'node:util';
import { join } from 'node:path';
import { projectRoot, githubRepo, readText } from './lib/local.mjs';
import { fetchRepoState } from './lib/github.mjs';
import { parsePlan } from './lib/plan.mjs';
import { runCli, printJson, refuse, envError } from './lib/cli.mjs';
import { ensureWorktree, pruneWorktrees, stopServers, assertTicketId } from './lib/worktree.mjs';

await runCli('ticket-worktree', async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { prune: { type: 'boolean', default: false }, 'stop-servers': { type: 'string' }, root: { type: 'string' }, 'no-install': { type: 'boolean', default: false } },
  });
  const root = values.root || projectRoot();

  if (values.prune) {
    const repo = githubRepo(root);
    if (!repo) throw envError('no github.com origin remote');
    const state = fetchRepoState(repo, { timeoutMs: 60000 });
    if (!state.ok) throw envError(`GitHub not reached: ${state.error}`);
    printJson({ pruned: await pruneWorktrees(root, state) });
    return;
  }

  if (values['stop-servers'] !== undefined) {
    assertTicketId(values['stop-servers']);
    printJson(await stopServers(root, values['stop-servers']));
    return;
  }

  const ticket = positionals[0];
  assertTicketId(ticket);
  const planText = readText(join(root, 'specs', 'plan.md'));
  if (!planText) throw refuse('no specs/plan.md');
  const entry = parsePlan(planText).tickets.find((t) => t.id === ticket);
  if (!entry) throw refuse(`${ticket} is not in specs/plan.md`);
  if (entry.dropped) throw refuse(`${ticket} is dropped in the Plan`);
  printJson(await ensureWorktree(root, ticket, entry.title, { installDeps: !values['no-install'] }));
});
