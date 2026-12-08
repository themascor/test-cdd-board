#!/usr/bin/env node
// ticket-mark: the only writer of the halt, adopt, stopped, review, ready, rework and
// person-action records (template-spec §6.5), and the reader of the person's PR comments
// for rework (R-BUILD-08).
//   node .claude/pipeline/ticket-mark.mjs halt T-NN --kind <kind> --body-file <f>
//   node .claude/pipeline/ticket-mark.mjs adopt T-NN
//   node .claude/pipeline/ticket-mark.mjs stopped T-NN          (the human confirmed no /build runs it)
//   node .claude/pipeline/ticket-mark.mjs rework T-NN --reasons "<reasons>"
//   node .claude/pipeline/ticket-mark.mjs person-action T-NN --body-file <f>
//   node .claude/pipeline/ticket-mark.mjs review T-NN --verdict pass|changes --body-file <f> [--round N]
//   node .claude/pipeline/ticket-mark.mjs ready T-NN
//   node .claude/pipeline/ticket-mark.mjs comments T-NN   (read only)
// Prints JSON. Exit 1: refused (the message says why). Exit 2: GitHub or git failed.

import { parseArgs } from 'node:util';
import { join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { projectRoot, githubRepo, readText, git, worktrees } from './lib/local.mjs';
import { fetchRepoState, gh, openPrForTicket } from './lib/github.mjs';
import { parsePlan } from './lib/plan.mjs';
import { runCli, printJson, refuse, envError } from './lib/cli.mjs';
import { assertTicketId, worktreePath } from './lib/worktree.mjs';
import { markHalt, markAdopt, markStopped, markReview, markReady, markRework, markPersonAction, reviewComments } from './lib/mark.mjs';

await runCli('ticket-mark', async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      kind: { type: 'string' },
      verdict: { type: 'string' },
      'body-file': { type: 'string' },
      round: { type: 'string' },
      reasons: { type: 'string' },
      root: { type: 'string' },
    },
  });
  const [command, ticket] = positionals;
  const COMMANDS = ['halt', 'adopt', 'stopped', 'review', 'ready', 'rework', 'person-action', 'comments'];
  if (!COMMANDS.includes(command)) throw refuse(`usage: ticket-mark ${COMMANDS.join('|')} T-NN …`);
  assertTicketId(ticket);
  const root = values.root || projectRoot();
  const repo = githubRepo(root);
  if (!repo) throw envError('no github.com origin remote');
  const state = fetchRepoState(repo, { timeoutMs: 60000 });
  if (!state.ok) throw envError(`GitHub not reached: ${state.error}`);
  const readBody = () => {
    const f = values['body-file'];
    if (!f) throw refuse('--body-file is required');
    return f === '-' ? readFileSync(0, 'utf8') : readFileSync(f, 'utf8');
  };
  const entryHash = () => {
    const entry = parsePlan(readText(join(root, 'specs', 'plan.md')) || '').tickets.find((t) => t.id === ticket);
    if (!entry) throw refuse(`${ticket} is not in specs/plan.md`);
    return entry.hash;
  };
  const ctx = { repo, state, ticket, ghRun: gh };

  if (command === 'halt') printJson(markHalt({ ...ctx, kind: values.kind, body: readBody() }));
  if (command === 'adopt' || command === 'stopped') {
    const worktree = worktrees(root).find((w) => w.ticket === ticket);
    const mark = command === 'adopt' ? markAdopt : markStopped;
    printJson(mark({ ...ctx, worktree, now: new Date().toISOString() }));
  }
  if (command === 'rework') printJson(markRework({ ...ctx, reasons: values.reasons }));
  if (command === 'person-action') printJson(markPersonAction({ ...ctx, body: readBody() }));
  if (command === 'review') {
    const wt = worktreePath(root, ticket);
    const worktreeHead = existsSync(wt) ? git(['rev-parse', 'HEAD'], wt) : null;
    printJson(markReview({ ...ctx, verdict: values.verdict, body: readBody(), round: values.round, entryHash: entryHash(), worktreeHead }));
  }
  if (command === 'ready') printJson(markReady({ ...ctx, entryHash: entryHash() }));
  if (command === 'comments') {
    const pr = openPrForTicket(state, ticket);
    if (!pr) throw refuse(`${ticket} has no open PR`);
    const get = (what) => {
      const r = gh(['api', '--paginate', '--slurp', `repos/${repo.owner}/${repo.name}/${what}`], { timeoutMs: 60000 });
      if (!r.ok) throw envError(`gh api …/${what} failed: ${r.error}`);
      return JSON.parse(r.stdout || '[]');
    };
    printJson(reviewComments({ ticket, pr, reviews: get(`pulls/${pr.number}/reviews`), lineComments: get(`pulls/${pr.number}/comments`), issueComments: get(`issues/${pr.number}/comments`) }));
  }
});
