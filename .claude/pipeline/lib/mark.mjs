// The four ticket-mark records (template-spec §6.5; R-BUILD-07, -11, -12, -16;
// R-REVIEW-03, -04), and the one read: a human's PR review comments (R-BUILD-08). Each takes the GitHub state from fetchRepoState and a `ghRun`
// function (lib/github.mjs `gh`, or a recorder in self-tests).

import { refuse, envError } from './cli.mjs';
import { pipelineHalt, pipelineAdopt, pipelineReview, pipelineRework, pipelineStopped, personAction, planSync, reviewerStatus, reviewerSection, reworkRequest, writerLine, pipelineComment, HALT_KINDS, LABEL_HALTED, LABEL_REWORK, LABEL_PERSON_ACTION, STATUS_CONTEXT } from './markers.mjs';
import { issueForTicket, openPrForTicket, repoArgs } from './github.mjs';
import { quietMinutes, abandoned, QUIET_MINUTES, STOPPED_QUIET_MINUTES, REQUIRED_CI } from './state.mjs';

export const REVIEW_LIMIT = 3;

const byTime = (a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);

function call(ghRun, args, opts) {
  const r = ghRun(args, opts);
  if (!r.ok) throw envError(`gh ${args.slice(0, 2).join(' ')} failed: ${r.error}`);
  return (r.stdout || '').trim();
}

/** Where a halt goes: the open PR, or the Issue when there's no PR (§6.5). */
export function haltTarget(state, ticket) {
  const pr = openPrForTicket(state, ticket);
  if (pr) return { type: 'pr', number: pr.number };
  const issue = issueForTicket(state, ticket);
  return issue && issue.state === 'OPEN' ? { type: 'issue', number: issue.number } : null;
}

/** `ticket-mark halt`: the label first, then the comment, so a half-done halt still shows as halted (R-BUILD-12). */
export function markHalt({ repo, state, ticket, kind, body, ghRun }) {
  if (!HALT_KINDS.includes(kind)) throw refuse(`unknown halt kind "${kind}"; one of ${HALT_KINDS.join(', ')}`);
  if (!body?.trim()) throw refuse('the halt comment is empty: say what happened, what was tried and what the human can do next');
  const target = haltTarget(state, ticket);
  if (!target) throw refuse(`${ticket} has no open PR or open Issue to halt`);
  call(ghRun, [target.type, 'edit', String(target.number), '--add-label', LABEL_HALTED, ...repoArgs(repo)]);
  const url = call(ghRun, [target.type, 'comment', String(target.number), '--body-file', '-', ...repoArgs(repo)],
    { input: pipelineComment(pipelineHalt.format({ ticket, kind }), '/build', body) });
  return { ticket, kind, target, url };
}

/** Why a PR may not be adopted now (R-BUILD-16, §6.5), or []. */
export function adoptProblems(pr, worktree, now) {
  if (!pr) return ['there is no open PR'];
  if (!pr.isDraft) return [`PR #${pr.number} is marked ready, not a draft`];
  if (abandoned(pr, worktree, now)) return [];
  const quiet = quietMinutes(pr, worktree, now);
  return [`PR #${pr.number} was active ${Math.floor(quiet)} min ago: possibly live, so leave it (abandoned after ${QUIET_MINUTES} min, or ${STOPPED_QUIET_MINUTES} min once the human confirms no /build is running)`];
}

/** `ticket-mark stopped` (R-NEXT-09, §6.5): the human confirmed no /build is running this draft. */
export function markStopped({ repo, state, ticket, worktree, now, ghRun }) {
  const pr = openPrForTicket(state, ticket);
  if (!pr) throw refuse(`${ticket} has no open PR`);
  if (!pr.isDraft) throw refuse(`PR #${pr.number} is marked ready, not a draft`);
  const quiet = quietMinutes(pr, worktree, now);
  if (quiet < STOPPED_QUIET_MINUTES) throw refuse(`PR #${pr.number} was active ${Math.floor(quiet * 60)} s ago: wait until it has been quiet for ${STOPPED_QUIET_MINUTES} min`);
  const url = call(ghRun, ['pr', 'comment', String(pr.number), '--body-file', '-', ...repoArgs(repo)],
    { input: pipelineComment(pipelineStopped.format({ ticket }), '/build', `The human confirmed at ${now} that no \`/build\` session is running this draft, so \`/build\` may adopt it now.`) });
  return { ticket, pr: pr.number, url };
}

/** `ticket-mark adopt`: the pipeline-adopt comment, which also resets the quiet timer. */
export function markAdopt({ repo, state, ticket, worktree, now, ghRun }) {
  const pr = openPrForTicket(state, ticket);
  const problems = adoptProblems(pr, worktree, now);
  if (problems.length) throw refuse(problems.join('; '));
  const url = call(ghRun, ['pr', 'comment', String(pr.number), '--body-file', '-', ...repoArgs(repo)],
    { input: pipelineComment(pipelineAdopt.format({ ticket }), '/build', `Adopted by a \`/build\` session at ${now}: a fresh implementer continues from this PR's body, its commits and any uncommitted changes in the worktree, which it commits first as adopted work.`) });
  return { ticket, pr: pr.number, url };
}

/**
 * Review rounds in the current cycle (R-BUILD-11): pipeline-review comments since the
 * latest halt comment, since the entry last changed (its latest plan-sync comment), and
 * since the latest pipeline-rework marker that took a person's send-back.
 */
export function reviewRounds(comments, ticket) {
  const sorted = [...comments].sort(byTime);
  let start = 0;
  sorted.forEach((c, i) => {
    const h = pipelineHalt.parse(c.body);
    const s = planSync.parse(c.body);
    const r = pipelineRework.parse(c.body);
    if ((h && h.ticket === ticket) || (s && s.ticket === ticket) || (r && r.ticket === ticket && r.by === 'person')) start = i + 1;
  });
  return sorted.slice(start)
    .map((c) => ({ ...pipelineReview.parse(c.body), url: c.url, createdAt: c.createdAt }))
    .filter((r) => r.ticket === ticket);
}

/** Missing parts of a review comment body (R-REVIEW-03): blocking findings, nits and the visual table. */
export function reviewBodyProblems(body) {
  const want = ['Blocking', 'Nits', 'Visual'];
  return want.filter((h) => !new RegExp(`^#{2,4}\\s+${h}`, 'im').test(body || ''))
    .map((h) => `the review body needs a "### ${h}…" section (write "None" when it is empty)`);
}

/** `ticket-mark review`: one pipeline-review comment and the pipeline/reviewer status on the head (R-REVIEW-03). */
export function markReview({ repo, state, ticket, verdict, body, round, entryHash, worktreeHead, ghRun }) {
  if (verdict !== 'pass' && verdict !== 'changes') throw refuse('--verdict is pass or changes');
  const pr = openPrForTicket(state, ticket);
  if (!pr) throw refuse(`${ticket} has no open PR`);
  if (!pr.head?.oid) throw refuse(`PR #${pr.number} has no head commit`);
  const problems = reviewBodyProblems(body);
  if (problems.length) throw refuse(problems.join('; '));
  const issue = issueForTicket(state, ticket);
  const rounds = reviewRounds([...pr.comments, ...(issue?.comments || [])], ticket);
  const next = rounds.length + 1;
  if (round !== undefined && round !== null && Number(round) !== next) throw refuse(`round ${round} isn't the next one: this is round ${next}`);
  if (next > REVIEW_LIMIT) throw refuse(`${REVIEW_LIMIT} rounds are recorded already: halt ${ticket} as review-limit instead`);
  if (worktreeHead && worktreeHead !== pr.head.oid) {
    throw refuse(`the PR's head is ${pr.head.oid.slice(0, 7)} but the worktree is at ${worktreeHead.slice(0, 7)}: the PR moved, so review the new head before recording`);
  }
  const text = pipelineComment(pipelineReview.format({ ticket, round: next }), 'reviewer', `**Verdict: ${verdict}** (round ${next} of at most ${REVIEW_LIMIT}, head ${pr.head.oid.slice(0, 7)})\n\n${body.trim()}`);
  const url = call(ghRun, ['pr', 'comment', String(pr.number), '--body-file', '-', ...repoArgs(repo)], { input: text });
  call(ghRun, ['api', '-X', 'POST', `repos/${repo.owner}/${repo.name}/statuses/${pr.head.oid}`,
    '-f', `state=${verdict === 'pass' ? 'success' : 'failure'}`,
    '-f', `context=${STATUS_CONTEXT}`,
    '-f', `description=${reviewerStatus.format({ ticket, round: next, hash: entryHash })}`,
    '-f', `target_url=${url}`]);
  return {
    ticket, pr: pr.number, round: next, verdict, url,
    review_limit: verdict === 'changes' && next >= REVIEW_LIMIT,
    rounds: [...rounds.map((r) => r.url), url],
  };
}

/** Why a PR may not be marked ready (§6.5 `ticket-mark ready`), and the reviewer pass it would cite. */
export function readyProblems(pr, ticket, entryHash) {
  if (!pr) return { problems: [`${ticket} has no open PR`], pass: null };
  const problems = [];
  if (pr.mergeable === 'CONFLICTING') problems.push(`PR #${pr.number} conflicts with main`);
  const contexts = pr.head?.contexts || [];
  for (const name of REQUIRED_CI) {
    const c = contexts.find((x) => x.name === name);
    if (!c) problems.push(`CI job ${name} hasn't reported on the head commit`);
    else if (c.state !== 'success') problems.push(`CI job ${name} is ${c.state} on the head commit`);
  }
  const rev = contexts.find((x) => x.name === STATUS_CONTEXT);
  const parsed = rev ? reviewerStatus.parse(rev.description) : null;
  let pass = null;
  if (!rev) problems.push(`${STATUS_CONTEXT} isn't set on the head commit: a push since the review clears it, so review again`);
  else if (rev.state !== 'success') problems.push(`${STATUS_CONTEXT} is ${rev.state} on the head commit`);
  else if (!parsed || parsed.ticket !== ticket) problems.push(`${STATUS_CONTEXT} on the head commit is not for ${ticket}`);
  else if (parsed.hash !== entryHash) problems.push(`${STATUS_CONTEXT} passed Plan entry ${parsed.hash}, but the entry is now ${entryHash}: review again`);
  else pass = { round: parsed.round, url: rev.url };
  return { problems, pass };
}

/** Put `line` as the content of the PR body's Reviewer section (section 6), adding the section if missing. */
export function fillReviewerSection(body, line) {
  const lines = (body || '').replace(/\r\n/g, '\n').split('\n');
  const idx = lines.findIndex((l) => /^#{2,3}\s+(?:6\.?\s+)?Reviewer\b/i.test(l));
  if (idx < 0) return `${(body || '').replace(/\s*$/, '')}\n\n## 6. Reviewer\n\n${line}\n`;
  const level = lines[idx].match(/^#+/)[0].length;
  const stop = new RegExp(`^#{1,${level}}\\s`);
  let end = idx + 1;
  while (end < lines.length && !stop.test(lines[end])) end++;
  return [...lines.slice(0, idx + 1), '', line, '', ...lines.slice(end)].join('\n');
}

/** `ticket-mark ready`: checks, then section 6, then `gh pr ready` (R-BUILD-07). */
export function markReady({ repo, state, ticket, entryHash, ghRun }) {
  const pr = openPrForTicket(state, ticket);
  const { problems, pass } = readyProblems(pr, ticket, entryHash);
  if (problems.length) throw refuse(`not marking ${ticket} ready:\n- ${problems.join('\n- ')}`);
  const body = fillReviewerSection(pr.body, reviewerSection.format(pass));
  call(ghRun, ['pr', 'edit', String(pr.number), '--body-file', '-', ...repoArgs(repo)], { input: body });
  if (pr.isDraft) call(ghRun, ['pr', 'ready', String(pr.number), ...repoArgs(repo)]);
  return { ticket, pr: pr.number, round: pass.round, review: pass.url };
}

/**
 * `ticket-mark rework` (R-BUILD-20): take a rework. The comment first (it takes a person's
 * send-back, so it never counts twice), then the label off, then back to draft.
 */
export function markRework({ repo, state, ticket, reasons, ghRun }) {
  const pr = openPrForTicket(state, ticket);
  if (!pr) throw refuse(`${ticket} has no open PR`);
  const list = (reasons || '').split(/\s*[;,]\s*/).map((r) => r.trim()).filter(Boolean);
  if (!list.length) throw refuse('--reasons is empty: give the reasons pipeline-status reported');
  const byPerson = list.some((r) => /sent back by the person|changes requested/i.test(r));
  const url = call(ghRun, ['pr', 'comment', String(pr.number), '--body-file', '-', ...repoArgs(repo)],
    { input: pipelineComment(pipelineRework.format({ ticket, by: byPerson ? 'person' : 'pipeline' }), '/build',
      `Rework started: ${list.join('; ')}.${pr.isDraft ? '' : ' Back to draft until it passes review again.'}${byPerson ? ' Review rounds start again from 1.' : ''}`) });
  if ((pr.labels || []).includes(LABEL_REWORK)) call(ghRun, ['pr', 'edit', String(pr.number), '--remove-label', LABEL_REWORK, ...repoArgs(repo)]);
  if (!pr.isDraft) call(ghRun, ['pr', 'ready', String(pr.number), '--undo', ...repoArgs(repo)]);
  return { ticket, pr: pr.number, by: byPerson ? 'person' : 'pipeline', reasons: list, url, draft: true };
}

/** `ticket-mark person-action` (R-BUILD-21): one Issue saying what the person must do outside the code. */
export function markPersonAction({ repo, state, ticket, body, ghRun }) {
  const text = (body || '').trim();
  if (!text) throw refuse('the person-action body is empty: say what to do, whether before or after merging, and what to comment back');
  const open = (state.issues || []).find((i) => i.state === 'OPEN' && personAction.parse((i.body || '').split('\n')[0])?.ticket === ticket);
  if (open) throw refuse(`${ticket} already has an open person-action Issue, #${open.number}`);
  const first = text.split('\n')[0].replace(/^[#*\s-]+/, '').slice(0, 80);
  const out = call(ghRun, ['issue', 'create', '--title', `${ticket}: needs from you: ${first}`, '--label', LABEL_PERSON_ACTION, '--body-file', '-', ...repoArgs(repo)],
    { input: `${personAction.format({ ticket })}\n${writerLine.format('/build')}\n\n${text}\n\nWhen it is done, comment the result here and close this Issue: Tickets that need it wait until then.\n` });
  const m = /\/issues\/(\d+)/.exec(out);
  return { ticket, issue: m ? Number(m[1]) : null, url: out };
}

/**
 * `ticket-mark comments`: a human's PR review, for a rework implementer (R-BUILD-08). Read
 * only: review bodies and line comments come from two REST GETs, which `gh pr view --json`
 * doesn't cover, so no `gh api` allow pattern (which would also match a POST) is needed.
 * Agents never write PR reviews (`gh pr review` is denied), so every one here is a human's.
 */
export function reviewComments({ ticket, pr, reviews = [], lineComments = [], issueComments = [] }) {
  const head = pr.head?.date || null;
  const since = (at) => Boolean(head && at && at > head);
  const taken = flatComments(issueComments).filter((c) => pipelineRework.parse(c.body)).map((c) => c.created_at).sort().at(-1) || null;
  const flat = (pages) => pages.flat(Infinity);
  const byAt = (a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  return {
    ticket,
    pr: pr.number,
    head: pr.head?.oid ? pr.head.oid.slice(0, 7) : null,
    reviews: flat(reviews)
      .filter((r) => r.state !== 'PENDING' && (r.body?.trim() || r.state === 'CHANGES_REQUESTED'))
      .map((r) => ({ author: r.user?.login || null, state: r.state, at: r.submitted_at || null, since_head: since(r.submitted_at), url: r.html_url || '', body: r.body || '' }))
      .sort(byAt),
    line_comments: flat(lineComments)
      .map((c) => ({ author: c.user?.login || null, path: c.path, line: c.line ?? c.original_line ?? null, outdated: c.line == null, reply_to: c.in_reply_to_id ?? null, at: c.created_at || null, since_head: since(c.created_at), url: c.html_url || '', body: c.body || '' }))
      .sort(byAt),
    // The person's PR comments (R-GIT-13: those without the Pipeline's line), a /rework one
    // marked as a request when it is newer than the latest pipeline-rework marker too.
    comments: flatComments(issueComments)
      .filter((c) => !writerLine.test(c.body) && !/^\s*<!--\s*(?:plan-sync|pipeline-)/.test(c.body || ''))
      .map((c) => ({
        author: c.user?.login || null, at: c.created_at || null, since_head: since(c.created_at), url: c.html_url || '', body: c.body || '',
        ...(reworkRequest.test(c.body) ? { request: since(c.created_at) && (!taken || c.created_at > taken), instructions: reworkRequest.text(c.body) } : {}),
      }))
      .sort(byAt),
  };
}

const flatComments = (pages) => pages.flat(Infinity);
