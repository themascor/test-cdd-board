// The Pipeline state machine (template-spec §5.2 STATE, §5.19 DONE, §6.3).
// A pure function: every input is passed in, so self-tests can drive it with fixtures.

import { parseSpec, openQuestions, specApproved, specExitProblems, liveAcs, retiredAcIds, agentDecisions } from './spec.mjs';
import { parsePlan, liveTickets, planApproved, findCycle, deriveWaves, wavesMatch, haltSettledByPlan, REQUIRED_KEYS } from './plan.mjs';
import { pipelineHalt, planSync, pipelineRework, pipelineStopped, personAction, reworkRequest, writerLine, reviewerStatus, agentTrailer, implementsOf, LABEL_HALTED, LABEL_REWORK, STATUS_CONTEXT } from './markers.mjs';
import { issueForTicket, prsForTicket } from './github.mjs';
import { TESTED_KINDS } from './actrace.mjs';

export const QUIET_MINUTES = 30;
/** Quiet time before a draft the human confirmed stopped may be adopted (R-NEXT-09). */
export const STOPPED_QUIET_MINUTES = 2;
export const REQUIRED_CI = ['lint', 'test', 'build', 'e2e', 'ac-trace', 'pr-title'];

const minutesBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 60000;
const latest = (...dates) => dates.filter(Boolean).sort().at(-1) || null;

function result(stage, state, gate, nextAction, details, input) {
  return {
    stage,
    state,
    gate: gate || null,
    next_action: nextAction,
    details,
    max_tickets: input.maxTickets ?? 3,
    template_version: input.templateVersion || '',
  };
}

// ---------- GitHub lookups ----------

const issueFor = (id, gh) => issueForTicket(gh, id);
const prsFor = (id, gh) => prsForTicket(gh, id);

function lastMarker(comments, parser) {
  for (let i = comments.length - 1; i >= 0; i--) {
    const parsed = parser.parse(comments[i].body);
    if (parsed) return { ...parsed, createdAt: comments[i].createdAt, url: comments[i].url };
  }
  return null;
}

function reviewerOnHead(pr) {
  const c = pr?.head?.contexts.find((x) => x.name === STATUS_CONTEXT);
  return c ? { ...c, parsed: reviewerStatus.parse(c.description) } : null;
}

function ciFailing(pr) {
  return (pr?.head?.contexts || []).some((c) => c.name !== STATUS_CONTEXT && ['failure', 'error'].includes(c.state));
}

/** When a draft PR last showed life (§6.5): a push, a PR comment other than pipeline-stopped, a worktree change. */
export function lastSignOfLife(pr, worktree) {
  const comments = (pr.comments || []).filter((c) => !pipelineStopped.parse(c.body));
  return latest(pr.head?.date, comments.at(-1)?.createdAt, worktree?.latestChange);
}

/**
 * Minutes since a draft PR last showed life (§6.5): a push to its branch, a PR comment
 * (a pipeline-adopt comment included; a pipeline-stopped comment not), or a file change
 * in its local worktree.
 */
export function quietMinutes(pr, worktree, now) {
  const last = lastSignOfLife(pr, worktree);
  return last ? minutesBetween(last, now) : Infinity;
}

/** True when the human confirmed this draft's agent stopped after its last sign of life (R-NEXT-09). */
export function confirmedStopped(pr, worktree) {
  const last = lastSignOfLife(pr, worktree);
  return (pr.comments || []).some((c) => pipelineStopped.parse(c.body) && (!last || c.createdAt > last));
}

/** A draft that may be adopted now (§6.5): quiet 30 minutes, or confirmed stopped and quiet 2. */
export function abandoned(pr, worktree, now) {
  const quiet = quietMinutes(pr, worktree, now);
  return quiet >= QUIET_MINUTES || (quiet >= STOPPED_QUIET_MINUTES && confirmedStopped(pr, worktree));
}

/**
 * The person's send-backs on a PR marked ready (R-STATE-15, R-BUILD-20): a `/rework` comment
 * or a "changes requested" review newer than the head commit and the latest pipeline-rework
 * marker, or the pipeline:rework label. Returns the reasons, [] when there are none.
 */
export function personSendBacks(pr) {
  if (!pr || pr.isDraft) return [];
  const head = pr.head?.date || null;
  const taken = lastMarker(pr.comments || [], pipelineRework)?.createdAt || null;
  const fresh = (at) => Boolean(at) && (!head || at > head) && (!taken || at > taken);
  const reasons = [];
  if ((pr.comments || []).some((c) => reworkRequest.test(c.body) && !writerLine.test(c.body) && fresh(c.createdAt))) reasons.push('sent back by the person (/rework)');
  if ((pr.labels || []).includes(LABEL_REWORK)) reasons.push(`sent back by the person (${LABEL_REWORK})`);
  if ((pr.reviews || []).some((r) => r.state === 'CHANGES_REQUESTED' && fresh(r.submittedAt))) reasons.push('changes requested');
  return reasons;
}

/**
 * `main`'s CI (§6.9 Reading main's CI, R-STATE-22): the newest commit whose six jobs have
 * all completed, skipping a commit with a cancelled job. {state: green|red|unknown, sha,
 * failing, running}. No CI on main yet (before T-01 merges) counts as green.
 */
export function mainCi(main) {
  const commits = main?.commits || [];
  const jobs = (c) => REQUIRED_CI.map((name) => c.contexts.find((x) => x.name === name));
  const ran = commits.filter((c) => jobs(c).some(Boolean));
  if (!ran.length) return { state: 'green', sha: null, failing: [], running: null };
  const running = jobs(ran[0]).some((j) => !j || j.state === 'pending') ? ran[0].oid : null;
  for (const c of ran) {
    const js = jobs(c);
    if (js.some((j) => !j || j.state === 'pending' || j.cancelled)) continue;
    const failing = REQUIRED_CI.filter((name, i) => js[i].state !== 'success');
    return { state: failing.length ? 'red' : 'green', sha: c.oid, failing, running };
  }
  return { state: 'unknown', sha: null, failing: [], running };
}

/** Everything known about one Ticket on GitHub, plus its classification (R-STATE-15). */
export function classifyTicket(t, ctx) {
  const { gh, plan, now, mine, worktreeByTicket, merged, rejected } = ctx;
  const issue = issueFor(t.id, gh);
  const prs = prsFor(t.id, gh);
  const open = prs.filter((p) => p.state === 'OPEN').at(-1) || null;
  const mergedPr = prs.filter((p) => p.state === 'MERGED').at(-1) || null;
  const closedPr = prs.filter((p) => p.state === 'CLOSED').at(-1) || null;
  const base = { ticket: t.id, issue: issue?.number ?? null, pr: (open || mergedPr || closedPr)?.number ?? null };

  if (mergedPr) return { ...base, kind: 'merged', prObj: mergedPr };
  if (issue && issue.state === 'CLOSED' && issue.stateReason === 'NOT_PLANNED') return { ...base, kind: 'rejected' };

  const target = open || issue;
  const haltComment = target ? lastMarker([...(issue?.comments || []), ...(open?.comments || [])].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)), pipelineHalt) : null;
  const labelled = Boolean(target?.labels.includes(LABEL_HALTED));
  if (labelled) return { ...base, kind: 'halted', halt: haltComment, prObj: open };

  // A blocker neither merged nor rejected (R-STATE-15): a Plan change can give an open PR one.
  const waitingOn = t.blockedBy.filter((b) => plan.tickets.some((x) => x.id === b && !x.dropped) && !merged.has(b) && !rejected.has(b));

  if (open) {
    const headDate = open.head?.date || null;
    const reasons = [];
    if (haltComment && (!headDate || haltComment.createdAt > headDate)) reasons.push('halt label removed');
    reasons.push(...personSendBacks(open));
    const synced = lastMarker(open.comments, planSync);
    if (synced && synced.ticket === t.id && (!headDate || synced.createdAt > headDate)) reasons.push(`Plan v${synced.planVersion} changed the entry`);
    const rev = reviewerOnHead(open);
    if (rev?.parsed && rev.parsed.hash !== t.hash && !reasons.some((r) => r.startsWith('Plan v'))) reasons.push('Plan entry changed since review');
    if (!open.isDraft && open.mergeable === 'CONFLICTING') reasons.push('conflicts with main');
    if (!open.isDraft && ciFailing(open)) reasons.push('CI red');
    // A rework already taken (a pipeline-rework marker newer than the head, R-BUILD-20) is
    // in progress until the next push: only a newer send-back from the person counts again.
    const taken = lastMarker(open.comments || [], pipelineRework)?.createdAt || null;
    if (taken && (!headDate || taken > headDate)) {
      const keep = personSendBacks(open);
      reasons.splice(0, reasons.length, ...keep);
    }
    if (reasons.length && waitingOn.length) return { ...base, kind: 'waiting', waitingOn, reworkReasons: reasons, prObj: open };
    if (reasons.length) return { ...base, kind: 'rework', reasons, prObj: open };
    if (!open.isDraft) return { ...base, kind: 'in-review', prObj: open };
    if (mine.includes(t.id)) return { ...base, kind: 'in-flight', prObj: open };
    const wt = worktreeByTicket.get(t.id);
    const quiet = quietMinutes(open, wt, now);
    return { ...base, kind: abandoned(open, wt, now) ? 'abandoned' : 'possibly-live', quietMinutes: Math.floor(quiet), prObj: open };
  }

  if (closedPr && issue?.state !== 'CLOSED') return { ...base, kind: 'closed-unmerged', prObj: closedPr };

  if (waitingOn.length) return { ...base, kind: 'waiting', waitingOn };
  const actions = t.blockedBy.map((b) => ctx.personActions?.get(b)).filter(Boolean);
  if (actions.length) return { ...base, kind: 'waiting', waitingOn: [], personActions: actions.map((a) => a.number) };
  return { ...base, kind: 'ready' };
}

function describeBlocker(id, byTicket) {
  const c = byTicket.get(id);
  if (!c) return `${id}`;
  const where = c.pr ? `PR #${c.pr}` : 'no PR';
  const label = { 'in-review': 'in review', 'in-flight': 'in flight', 'possibly-live': 'draft', abandoned: 'draft, quiet', ready: 'not started', waiting: 'waiting' }[c.kind] || c.kind;
  return `${id} (${c.pr ? `${where} ${label}` : label})`;
}

function ticketDetail(c, byTicket) {
  const d = { kind: c.kind, ticket: c.ticket };
  if (c.pr) d.pr = c.pr;
  if (c.issue) d.issue = c.issue;
  if (c.blockerPersonActions && ['ready', 'rework', 'abandoned'].includes(c.kind)) d.person_actions = c.blockerPersonActions;
  switch (c.kind) {
    case 'ready': d.text = `${c.ticket} ready`; break;
    case 'waiting': {
      const on = [
        ...c.waitingOn.map((b) => describeBlocker(b, byTicket)),
        ...(c.personActions || []).map((n) => `person action #${n}`),
        ...(c.redMain ? [c.redMain] : []),
      ];
      d.text = `${c.ticket} waiting on ${on.join(', ')}${c.reworkReasons ? ` (then rework PR #${c.pr}: ${c.reworkReasons.join(', ')})` : ''}`;
      break;
    }
    case 'in-flight': d.text = `${c.ticket} in flight (PR #${c.pr})`; break;
    case 'in-review': d.text = `${c.ticket} PR #${c.pr} ready for review`; break;
    case 'rework': d.text = `${c.ticket} PR #${c.pr} needs rework: ${c.reasons.join(', ')}`; d.reasons = c.reasons; break;
    case 'halted': d.text = `${c.ticket} halted${c.halt ? ` (${c.halt.kind}): ${c.halt.url}` : ' (no halt comment found)'}`; d.halt_kind = c.halt?.kind || null; break;
    case 'abandoned': d.text = `${c.ticket} PR #${c.pr} abandoned: quiet for ${c.quietMinutes} min`; d.quiet_minutes = c.quietMinutes; break;
    case 'possibly-live': d.text = `${c.ticket} PR #${c.pr} possibly live: quiet for ${c.quietMinutes} min`; d.quiet_minutes = c.quietMinutes; break;
    case 'closed-unmerged': d.text = `${c.ticket} PR #${c.pr} closed without merging`; break;
    case 'rejected': d.text = `${c.ticket} rejected by the human (Issue #${c.issue} closed as not planned)`; break;
    case 'merged': d.text = `${c.ticket} merged (PR #${c.pr})`; break;
    default: d.text = `${c.ticket} ${c.kind}`;
  }
  return d;
}

// ---------- Plan checks ----------

function ancestors(tickets) {
  const byId = new Map(tickets.map((t) => [t.id, t]));
  const memo = new Map();
  const up = (id, seen = new Set()) => {
    if (memo.has(id)) return memo.get(id);
    if (seen.has(id)) return new Set();
    seen.add(id);
    const s = new Set();
    for (const b of byId.get(id)?.blockedBy || []) {
      if (!byId.has(b)) continue;
      s.add(b);
      for (const a of up(b, seen)) s.add(a);
    }
    memo.set(id, s);
    return s;
  };
  return new Map(tickets.map((t) => [t.id, up(t.id)]));
}

const areaKey = (a) => a.replace(/\/+$/, '') + '/';
const areasOverlap = (a, b) => a.some((x) => b.some((y) => areaKey(x).startsWith(areaKey(y)) || areaKey(y).startsWith(areaKey(x))));

/** Pairs of Tickets that can run at once and list overlapping Areas (R-STATE-14). */
export function overlapWarnings(plan) {
  const live = liveTickets(plan);
  const anc = ancestors(live);
  const out = [];
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (anc.get(a.id).has(b.id) || anc.get(b.id).has(a.id)) continue;
      if (areasOverlap(a.areas, b.areas)) out.push({ kind: 'overlap', text: `${a.id} and ${b.id} can run at once and list overlapping Areas` });
    }
  }
  return out;
}

/** Problems that fail the /plan exit check (R-STATE-10). `gh` adds the frozen-entry check. */
export function planExitProblems(plan, spec, gh) {
  const problems = [];
  const live = liveTickets(plan);
  if (!plan.specVersion) problems.push('spec_version not recorded');
  const t01 = live.find((t) => t.id === 'T-01');
  if (!t01) problems.push('T-01 (the scaffold) is missing');
  else {
    const anc = ancestors(live);
    for (const t of live) if (t.id !== 'T-01' && !anc.get(t.id).has('T-01')) problems.push(`${t.id} is not blocked by T-01`);
  }
  for (const t of live) for (const k of REQUIRED_KEYS) if (!(k in t.keys)) problems.push(`${t.id} has no ${k}`);
  const cycle = findCycle(live);
  if (cycle) problems.push(`Blocked by cycle: ${cycle.join(' → ')}`);
  else if (!wavesMatch(plan.waves, deriveWaves(live))) problems.push('the Build order waves differ from the waves derived from Blocked by');
  const implemented = new Set(live.flatMap((t) => t.implements));
  for (const ac of liveAcs(spec)) if (!implemented.has(ac.id)) problems.push(`${ac.id} is in no Ticket's Implements`);
  for (const g of plan.gaps) if (g.status === 'open') problems.push(`${g.id} is open`);
  if (plan.status !== 'in-review' && plan.status !== 'approved') problems.push(`status is ${plan.status || 'missing'}, not in-review`);
  if (gh) {
    for (const t of live) {
      const merged = prsFor(t.id, gh).some((p) => p.state === 'MERGED');
      const issue = issueFor(t.id, gh);
      if (merged && issue?.marker && issue.marker.hash !== t.hash) problems.push(`${t.id} is merged, but its entry changed (frozen: add a Follow-up Ticket instead)`);
    }
  }
  return problems;
}

/** The impact table at the Plan Gate (R-STATE-14). */
export function impactTable(plan, gh) {
  const rows = [];
  for (const t of plan.tickets) {
    const issue = issueFor(t.id, gh);
    const prs = prsFor(t.id, gh);
    const open = prs.find((p) => p.state === 'OPEN');
    const merged = prs.some((p) => p.state === 'MERGED');
    const prState = merged ? 'merged' : open ? (open.isDraft ? `PR #${open.number} draft` : `PR #${open.number} ready`) : issue ? 'no PR' : 'not published';
    let effect = 'unchanged';
    if (t.dropped) effect = open ? 'PR closed' : issue && issue.state === 'OPEN' ? 'Issue closed' : 'unchanged';
    else if (!issue) effect = t.follows ? `follow-up added (follows ${t.follows})` : 'Issue created';
    else if (issue.marker?.hash !== t.hash && !merged) effect = open ? 'PR → draft, rework' : 'Issue edited';
    if (effect !== 'unchanged' || open) rows.push({ kind: 'impact', ticket: t.id, text: `${t.id} | ${prState} | ${effect}` });
  }
  return rows;
}

// ---------- Done check ----------

/** Warnings for a finished Pipeline (R-DONE-01). */
export function doneWarnings({ spec, merged, testIndex, prCommits }) {
  const warnings = [];
  const w = (ticket, text) => warnings.push({ kind: 'done-warning', ticket, text: `${ticket}: ${text}` });
  const implementedOnMain = new Set();
  for (const c of merged) {
    const pr = c.prObj;
    for (const id of implementsOf(pr.body).ids) implementedOnMain.add(id);
    const contexts = pr.head?.contexts || [];
    // Judged per job by its latest completed run (§6.9 Reading CI, B-76).
    const notGreen = REQUIRED_CI.filter((name) => contexts.find((x) => x.name === name)?.state !== 'success');
    const rev = contexts.find((x) => x.name === STATUS_CONTEXT);
    for (const name of notGreen) w(c.ticket, `PR #${pr.number} merged while ${name} was not green`);
    if (rev?.state !== 'success') w(c.ticket, `PR #${pr.number} merged while ${STATUS_CONTEXT} was not green`);
    const msgs = prCommits?.get(pr.number);
    if (msgs) {
      const hand = msgs.filter((m) => !agentTrailer.parse(m.message));
      if (hand.length) w(c.ticket, `PR #${pr.number} has ${hand.length} commit(s) without the Pipeline-Agent trailer (pushed by hand): ${hand.map((m) => m.oid.slice(0, 7)).join(', ')}`);
    }
  }
  if (testIndex) {
    for (const ac of liveAcs(spec)) {
      // Only an AC whose Verify needs a test (the ac-trace filter, B-75) needs a citing test name.
      const needsTest = ac.verify.some((k) => TESTED_KINDS.includes(k));
      if (needsTest && !testIndex.has(ac.id)) warnings.push({ kind: 'done-warning', text: `${ac.id}: no test name on main cites it` });
      if (!implementedOnMain.has(ac.id)) warnings.push({ kind: 'done-warning', text: `${ac.id}: no merged PR's Implements line names it` });
    }
    for (const id of retiredAcIds(spec)) {
      for (const hit of testIndex.get(id) || []) warnings.push({ kind: 'done-warning', text: `${id} is superseded or dropped, but a test still cites it: ${hit.file}: "${hit.name}"` });
    }
  }
  return warnings;
}

// ---------- The state machine ----------

/**
 * Compute the Pipeline state. Input:
 *   briefFiles [{path, sha256}], specText, planText, planTime (ISO),
 *   github {issues, prs} | null, githubError, worktrees [], mine [T-NN],
 *   now (ISO), maxTickets, templateVersion, testIndex (Map), prCommits (Map).
 */
export function computeState(input) {
  const now = input.now || new Date().toISOString();
  const mine = input.mine || [];
  const gh = input.github || null;
  // Listed in every status block (R-STATE-22, R-STATE-23): main's CI when it isn't green,
  // and each open person-action Issue.
  const personActions = gh ? openPersonActions(gh) : new Map();
  const ci = gh ? mainCi(gh.main) : null;
  const extras = [
    ...(ci ? mainCiDetails(ci) : []),
    ...[...personActions.values()].map((a) => ({ kind: 'person-action', ticket: a.ticket, issue: a.number, text: `person action #${a.number} (${a.ticket}) is open: ${a.title}` })),
  ];
  const R = (stage, state, gate, next, details = []) => result(stage, state, gate, next, [...details, ...extras], input);

  // Brief (R-STATE-04, -05, -06)
  const brief = input.briefFiles || [];
  if (brief.length === 0) return R('none', 'blocked', null, 'drop the Brief into specs/');
  if (!input.specText) return R('spec', 'due', null, 'run /next to start /spec: there is a Brief but no specs/spec.md');
  const spec = parseSpec(input.specText);
  const listed = new Map(spec.brief.map((b) => [b.path, b.sha256]));
  const changed = brief.filter((b) => listed.has(b.path) && listed.get(b.path) !== b.sha256).map((b) => b.path);
  const unlisted = brief.filter((b) => !listed.has(b.path)).map((b) => b.path);
  if (changed.length || unlisted.length) {
    const parts = [];
    if (changed.length) parts.push(`changed: ${changed.join(', ')}`);
    if (unlisted.length) parts.push(`not in the Spec: ${unlisted.join(', ')}`);
    return R('spec', 'due', null, `run /next: the Brief changed (${parts.join('; ')}), so /spec amends the Spec`);
  }

  // Open questions (R-STATE-07)
  const open = openQuestions(spec);
  if (open.length) {
    return R('spec', 'due', null, `answer ${open.length} open questions: run /next (or fill their Answer lines in specs/spec.md first)`,
      open.map((q) => ({ kind: 'open-question', text: `${q.id}: ${q.title}` })));
  }

  const plan = input.planText ? parsePlan(input.planText) : null;
  const specSources = [...spec.questions.map((q) => q.source), ...spec.decisions.map((d) => d.origin)].join('\n');

  // Spec Gaps not yet cited by the Spec (R-STATE-11, O-03)
  if (plan) {
    const uncited = plan.gaps.filter((g) => g.status === 'open' && !specSources.includes(g.id));
    if (uncited.length) {
      return R('spec', 'due', null, `run /next: /plan found ${uncited.length} Spec Gap(s) for /spec to settle`,
        uncited.map((g) => ({ kind: 'spec-gap', text: `${g.id}: ${g.title}` })));
    }
  }

  // Ticket classification needs the Plan and GitHub; halts feed the Stage rules.
  let classes = null;
  if (plan && gh) {
    const live = liveTickets(plan);
    const merged = new Set(live.filter((t) => prsFor(t.id, gh).some((p) => p.state === 'MERGED')).map((t) => t.id));
    const rejected = new Set(live.filter((t) => { const i = issueFor(t.id, gh); return i?.state === 'CLOSED' && i.stateReason === 'NOT_PLANNED' && !merged.has(t.id); }).map((t) => t.id));
    const worktreeByTicket = new Map((input.worktrees || []).map((w) => [w.ticket, w]));
    const ctx = { gh, plan, now, mine, worktreeByTicket, merged, rejected, personActions };
    classes = live.map((t) => classifyTicket(t, ctx));
    // A started Ticket's task message names its blockers' person-action Issues (R-BUILD-21).
    const asked = personActionsByTicket(gh);
    for (const c of classes) {
      const t = live.find((x) => x.id === c.ticket);
      const numbers = (t?.blockedBy || []).flatMap((b) => asked.get(b) || []);
      if (numbers.length) c.blockerPersonActions = numbers;
    }
  }
  const halts = (classes || []).filter((c) => c.kind === 'halted' && c.halt);

  // spec halts no Q-NN cites (R-STATE-13): a question cites a halt by its comment's URL, so a
  // second spec halt on the same Ticket is never taken as asked by the first one's question.
  const specHalts = halts.filter((c) => c.halt.kind === 'spec' && !(c.halt.url && spec.questions.some((q) => q.source.includes(c.halt.url))));
  if (specHalts.length) {
    return R('spec', 'due', null, `run /next: ${specHalts.map((c) => c.ticket).join(', ')} halted on a Spec question for /spec to ask`,
      specHalts.map((c) => ({ kind: 'halted', ticket: c.ticket, text: `${c.ticket} halted (spec): ${c.halt.url}` })));
  }

  // The /spec exit check and the Spec Gate (R-STATE-08, -09)
  const specProblems = specExitProblems(spec);
  if (specProblems.length) {
    return R('spec', 'due', null, 'run /next: the Spec is not finished', specProblems.map((p) => ({ kind: 'spec-check', text: p })));
  }
  if (!specApproved(spec)) {
    const decisions = agentDecisions(spec);
    return R('spec', 'gate', 'spec', approvalNext('specs/spec.md', spec.version),
      decisions.length ? [{ kind: 'agent-decisions', text: `agent-made Decisions to check: ${decisions.map((d) => d.id).join(', ')}` }] : []);
  }

  // The Plan (R-STATE-10, -12, -13)
  if (!plan) return R('plan', 'due', null, 'run /next to start /plan: the Spec is approved and there is no specs/plan.md');
  if (plan.specVersion !== String(spec.version)) {
    return R('plan', 'due', null, `run /next: the Plan was made from Spec v${plan.specVersion || '?'}, the Spec is now v${spec.version}, so /plan re-plans (no Ticket starts until the Plan is approved again)`);
  }
  const planHalts = halts.filter((c) => c.halt.kind === 'plan' && input.planTime && c.halt.createdAt > input.planTime);
  if (planHalts.length) {
    return R('plan', 'due', null, `run /next: ${planHalts.map((c) => c.ticket).join(', ')} halted on the Plan for /plan to fix`,
      planHalts.map((c) => ({ kind: 'halted', ticket: c.ticket, text: `${c.ticket} halted (plan): ${c.halt.url}` })));
  }
  const planProblems = planExitProblems(plan, spec, gh);
  if (planProblems.length) {
    return R('plan', 'due', null, 'run /next: the Plan is not finished', planProblems.map((p) => ({ kind: 'plan-check', text: p })));
  }
  if (!planApproved(plan, spec.version)) {
    const coverage = liveAcs(spec).map((ac) => ({ kind: 'coverage', text: `${ac.id} → ${liveTickets(plan).filter((t) => t.implements.includes(ac.id)).map((t) => t.id).join(', ')}` }));
    const details = [...coverage, ...overlapWarnings(plan), ...(gh ? impactTable(plan, gh) : [])];
    return R('plan', 'gate', 'plan', approvalNext('specs/plan.md', plan.version), details);
  }

  // Build (R-STATE-15, -16, -17, -20, -21)
  if (!gh) {
    return R('build', 'blocked', null, `GitHub not reached${input.githubError ? ` (${input.githubError})` : ''}: check \`gh auth status\` and the network`,
      [{ kind: 'offline', text: 'GitHub not reached: local files only' }]);
  }
  // A red main (R-STATE-22): /plan adds a fix Ticket; while one is open, only it starts.
  const liveIds = new Set(liveTickets(plan).map((t) => t.id));
  const fixers = plan.tickets.filter((t) => t.fixes && liveIds.has(t.id) && classes.find((c) => c.ticket === t.id)?.kind !== 'merged').map((t) => t.id);
  if (ci?.state === 'red' && !ci.running && !fixers.length) {
    return R('plan', 'due', null, `run /next: main is red at ${ci.sha.slice(0, 7)} (${ci.failing.join(', ')}), so /plan adds a Ticket that fixes it (if it is a flaky failure, re-run the failed jobs on GitHub instead)`);
  }
  if (ci && (ci.state === 'red' || ci.running)) {
    const hold = ci.state === 'red' && fixers.length
      ? `a red main (${fixers.join(', ')} fixes it)`
      : ci.state === 'red' ? `main's CI running on ${ci.running.slice(0, 7)}` : null;
    if (hold) {
      for (const c of classes) {
        if ((c.kind === 'ready' || c.kind === 'abandoned') && !fixers.includes(c.ticket)) {
          c.kind = 'waiting';
          c.waitingOn = [];
          c.redMain = hold;
        }
      }
    }
  }

  const byTicket = new Map(classes.map((c) => [c.ticket, c]));
  const details = classes.filter((c) => c.kind !== 'merged').map((c) => ticketDetail(c, byTicket));
  for (const w of input.worktrees || []) {
    if (w.dirty) details.push({ kind: 'dirty-worktree', ticket: w.ticket, text: `${w.ticket} worktree has uncommitted changes: ${w.changedFiles.slice(0, 5).join(', ')}${w.changedFiles.length > 5 ? ', …' : ''}` });
  }

  const sync = syncPending(plan, gh, halts, input.planTime);
  const of = (kind) => classes.filter((c) => c.kind === kind);
  const startable = [...of('rework'), ...of('abandoned'), ...of('ready')];
  if (sync.length || startable.length) {
    const parts = [];
    if (sync.length) parts.push(`sync ${sync.length} Issue change(s)`);
    if (of('rework').length) parts.push(`rework ${of('rework').map((c) => c.ticket).join(', ')}`);
    if (of('abandoned').length) parts.push(`adopt ${of('abandoned').map((c) => c.ticket).join(', ')}`);
    if (of('ready').length) parts.push(`start ${of('ready').map((c) => c.ticket).join(', ')}`);
    return R('build', 'due', null, `run /next to start /build: ${parts.join('; ')}`, [...sync, ...details]);
  }
  if (of('in-review').length) {
    return R('build', 'gate', 'pr', prGateNext(of('in-review'), plan, ci), details);
  }
  const halted = of('halted');
  const closed = of('closed-unmerged');
  if (halted.length || closed.length || personActions.size) {
    const parts = [
      ...halted.map((c) => `${c.ticket} is halted${c.halt ? ` (${c.halt.kind}): see ${c.halt.url}, do what it asks, then remove the ${LABEL_HALTED} label` : ''}`),
      ...closed.map((c) => `PR #${c.pr} (${c.ticket}) was closed without merging: reopen it, or close Issue #${c.issue} as not planned to reject the Ticket`),
      ...[...personActions.values()].map((a) => `do what Issue #${a.number} asks, comment the result there, and close it`),
    ];
    return R('build', 'blocked', null, parts.join('; '), details);
  }
  const live = [...of('in-flight'), ...of('possibly-live')];
  if (live.length) {
    return R('build', 'blocked', null, `wait for the running /build (${live.map((c) => c.ticket).join(', ')})`, details);
  }
  if (classes.every((c) => c.kind === 'merged' || c.kind === 'rejected')) {
    const merged = of('merged');
    const warnings = doneWarnings({ spec, merged, testIndex: input.testIndex, prCommits: input.prCommits });
    const notes = of('rejected').map((c) => ticketDetail(c, byTicket));
    return R('build', 'done', null, warnings.length ? `done, with ${warnings.length} warning(s)` : 'done', [...notes, ...warnings]);
  }
  return R('build', 'blocked', null, 'nothing can start: see the details', details);
}

/** The Gate's next action (R-STATE-09, B-58): the file, the three fields and their values. */
export function approvalNext(file, version) {
  return `review ${file}, then in its front matter set approval: approved_by: <your GitHub handle>, approved_at: <today, YYYY-MM-DD>, approved_version: ${version}, and save without formatting (VS Code: Save without Formatting)`;
}

/** The PR Gate's next action (R-STATE-21): merge order, one at a time, main's CI between merges. */
export function prGateNext(inReview, plan, ci) {
  const wave = new Map(deriveWaves(liveTickets(plan)).flatMap((w) => w.tickets.map((id) => [id, w.n])));
  const ordered = [...inReview].sort((a, b) => (wave.get(a.ticket) ?? 99) - (wave.get(b.ticket) ?? 99) || Number(a.ticket.slice(2)) - Number(b.ticket.slice(2)));
  const list = ordered.map((c) => `PR #${c.pr} (${c.ticket})`).join(', then ');
  const wait = ci?.running ? `wait for main's CI on ${ci.running.slice(0, 7)} to finish, then ` : '';
  return `${wait}review and merge ${list}: one at a time, and after each merge wait for main's CI to go green before merging the next`;
}

/** Every person-action Issue, open or closed, by the Ticket that asked: Map T-NN → [Issue number] (R-BUILD-21). */
export function personActionsByTicket(gh) {
  const out = new Map();
  for (const i of gh.issues || []) {
    const m = personAction.parse((i.body || '').split('\n')[0]);
    if (m) out.set(m.ticket, [...(out.get(m.ticket) || []), i.number]);
  }
  return out;
}

/** Open person-action Issues (§6.5, R-STATE-23), by the Ticket that asked: Map T-NN → {number, ticket, title}. */
export function openPersonActions(gh) {
  const out = new Map();
  for (const i of gh.issues || []) {
    const m = personAction.parse((i.body || '').split('\n')[0]);
    if (m && i.state === 'OPEN') out.set(m.ticket, { number: i.number, ticket: m.ticket, title: i.title });
  }
  return out;
}

/** The `main-ci` detail (R-STATE-22): only when main isn't green. */
export function mainCiDetails(ci) {
  const out = [];
  if (ci.state === 'red') out.push({ kind: 'main-ci', text: `main is red at ${ci.sha.slice(0, 7)}: ${ci.failing.join(', ')} failed` });
  if (ci.running) out.push({ kind: 'main-ci', text: `main's CI is running on ${ci.running.slice(0, 7)}` });
  return out;
}

/** The human block's Then: line (R-NEXT-04, §6.3). */
export function thenLine(state, { hook = false } = {}) {
  if (state.state === 'done') return 'check the app against the Brief; nothing else is due';
  return hook && state.state === 'due' ? 'run /next' : 'open a new session and run /next';
}

/** Issue changes pipeline-sync would make (R-STATE-20). */
export function syncPending(plan, gh, halts, planTime) {
  const out = [];
  for (const t of plan.tickets) {
    const issue = issueFor(t.id, gh);
    const merged = prsFor(t.id, gh).some((p) => p.state === 'MERGED');
    if (merged) continue;
    if (t.dropped) {
      if (issue && issue.state === 'OPEN') out.push({ kind: 'sync', ticket: t.id, text: `${t.id} dropped: close Issue #${issue.number}` });
      continue;
    }
    if (!issue) out.push({ kind: 'sync', ticket: t.id, text: `${t.id} not published yet` });
    else if (issue.marker.hash !== t.hash && issue.state === 'OPEN') out.push({ kind: 'sync', ticket: t.id, text: `${t.id} entry changed: update Issue #${issue.number}` });
  }
  for (const c of halts) {
    if (haltSettledByPlan(plan, c.ticket, c.halt, planTime)) {
      out.push({ kind: 'sync', ticket: c.ticket, text: `${c.ticket} ${c.halt.kind} halt is settled by the new Plan: clear its label` });
    }
  }
  return out;
}

/** True when the done check needs PR commit messages and a test index it wasn't given. */
export function needsDoneData(state, input) {
  return state.state === 'done' && (!input.testIndex || !input.prCommits);
}

