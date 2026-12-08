// Plan → Issues (template-spec §5.5 SYNC, §6.5). `syncActions` decides what to do from
// the Plan and the GitHub state (pure); `applySync` does it through a `ghRun` function.

import { planTicket, planSync, pipelineHalt, pipelineComment, writerLine, LABEL_TICKET, LABEL_HALTED } from './markers.mjs';

const W = writerLine.format('pipeline-sync');
import { issueForTicket, prsForTicket, openPrForTicket, repoArgs, numberFromUrl } from './github.mjs';
import { deriveWaves, haltSettledByPlan, KEY_ORDER } from './plan.mjs';
import { TICKET_ID } from './markdown.mjs';
import { envError } from './cli.mjs';

const SECTION_KEYS = new Set(['Done when', 'Notes']);

function dedent(value) {
  const [first, ...rest] = value.split('\n');
  const indents = rest.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return [first.trim(), ...rest.map((l) => l.slice(cut))].filter((l, i) => i > 0 || l).join('\n').trim();
}

/** The Issue body for a Ticket entry (§6.5): marker, provenance line, keys, then sections. */
export function renderIssue(t, { planVersion, specVersion, numbers = new Map() }) {
  const ref = (text) => text.replace(TICKET_ID, (id) => (numbers.has(id) ? `${id} (#${numbers.get(id)})` : id));
  const out = [
    planTicket.format({ ticket: t.id, planVersion, hash: t.hash }),
    `_Generated from \`specs/plan.md\` § ${t.id} at Plan v${planVersion}, against Spec v${specVersion}. Edits here are overwritten on the next sync._`,
    '',
  ];
  const sections = [];
  for (const [key, value] of Object.entries(t.keys)) {
    const multi = value.includes('\n');
    if (SECTION_KEYS.has(key) || multi || !KEY_ORDER.includes(key)) { sections.push([key, value]); continue; }
    const text = value.trim();
    out.push(`- **${key}:** ${key === 'Blocked by' || key === 'Follows' ? ref(text) : text}`);
  }
  for (const [key, value] of sections) out.push('', `## ${key}`, '', dedent(value));
  return out.join('\n') + '\n';
}

/** Keys of a rendered Issue body: {key: normalized text}. */
export function parseIssueRender(body) {
  const keys = {};
  let section = null;
  for (const line of (body || '').replace(/\r\n/g, '\n').split('\n')) {
    const h = /^## (.+)$/.exec(line);
    if (h) { section = h[1].trim(); keys[section] = ''; continue; }
    if (section) { keys[section] += line + '\n'; continue; }
    const k = /^- \*\*([^*]+?):\*\* ?(.*)$/.exec(line);
    if (k) keys[k[1]] = k[2];
  }
  const norm = (v) => v.replace(/ \(#\d+\)/g, '').replace(/\s+/g, ' ').trim();
  return Object.fromEntries(Object.entries(keys).map(([k, v]) => [k, norm(v)]));
}

/** The fields that differ between two renders (and the title), in Plan key order. */
export function changedFields(oldBody, newBody, oldTitle, newTitle) {
  const a = parseIssueRender(oldBody);
  const b = parseIssueRender(newBody);
  const names = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((k) => a[k] !== b[k])
    .sort((x, y) => (KEY_ORDER.indexOf(x) + 1 || 99) - (KEY_ORDER.indexOf(y) + 1 || 99));
  return [...(oldTitle !== newTitle ? ['title'] : []), ...names];
}

/** Tickets in an order where every blocker comes first: live ones by wave, then dropped. */
function syncOrder(plan) {
  const byId = new Map(plan.tickets.map((t) => [t.id, t]));
  const live = deriveWaves(plan.tickets).flatMap((w) => w.tickets).map((id) => byId.get(id));
  return [...live, ...plan.tickets.filter((t) => t.dropped)];
}

/** The latest halt comment for a Ticket across its Issue and open PR. */
function latestHalt(issue, pr, ticket) {
  const comments = [...(issue?.comments || []), ...(pr?.comments || [])].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  for (let i = comments.length - 1; i >= 0; i--) {
    const h = pipelineHalt.parse(comments[i].body);
    if (h && h.ticket === ticket) return { ...h, createdAt: comments[i].createdAt, url: comments[i].url };
  }
  return null;
}

/**
 * What pipeline-sync would do (R-SYNC-02..07), in order: [{type, ticket, …}].
 * Types: create, update, drop, clear-halt.
 */
export function syncActions({ plan, state, planTime }) {
  const actions = [];
  for (const t of syncOrder(plan)) {
    const issue = issueForTicket(state, t.id);
    const prs = prsForTicket(state, t.id);
    if (prs.some((p) => p.state === 'MERGED')) continue; // frozen
    if (issue && issue.state === 'CLOSED' && issue.stateReason !== 'NOT_PLANNED') continue; // R-SYNC-04
    const open = openPrForTicket(state, t.id);
    if (t.dropped) {
      const openIssue = issue?.state === 'OPEN' ? issue.number : null;
      if (openIssue || open) actions.push({ type: 'drop', ticket: t.id, issue: openIssue, pr: open?.number ?? null, reason: t.dropReason });
      continue;
    }
    if (!issue) { actions.push({ type: 'create', ticket: t.id }); continue; }
    if (issue.state !== 'OPEN') continue; // closed as not planned: rejected by the human (O-02)
    if (issue.marker.hash !== t.hash) {
      actions.push({ type: 'update', ticket: t.id, issue: issue.number, oldVersion: issue.marker.planVersion, pr: open ? { number: open.number, isDraft: open.isDraft } : null });
    }
  }
  for (const t of plan.tickets.filter((x) => !x.dropped)) {
    const issue = issueForTicket(state, t.id);
    const open = openPrForTicket(state, t.id);
    const target = open?.labels.includes(LABEL_HALTED) ? { type: 'pr', number: open.number }
      : issue?.state === 'OPEN' && issue.labels.includes(LABEL_HALTED) ? { type: 'issue', number: issue.number } : null;
    if (!target) continue;
    const halt = latestHalt(issue, open, t.id);
    if (haltSettledByPlan(plan, t.id, halt, planTime)) actions.push({ type: 'clear-halt', ticket: t.id, target, kind: halt.kind, haltUrl: halt.url });
  }
  return actions;
}

const LABELS = [
  { name: LABEL_TICKET, color: '0e8a16', description: 'A Ticket Issue made by pipeline-sync from specs/plan.md' },
  { name: LABEL_HALTED, color: 'b60205', description: 'Halted: see the pipeline-halt comment, then remove this label' },
];

/**
 * Carry out `actions`. `links.compare(oldVersion)` gives the compare link for a changed
 * entry, `links.plan` the link to the Plan; `pruneWorktree(ticket)` removes a dropped
 * Ticket's worktree. Returns the actions with their results.
 */
export async function applySync({ actions, plan, specVersion, state, repo, ghRun, links, pruneWorktree }) {
  const R = repoArgs(repo);
  const call = (args, opts) => {
    const r = ghRun(args, opts);
    if (!r.ok) throw envError(`gh ${args.slice(0, 2).join(' ')} failed: ${r.error}`);
    return (r.stdout || '').trim();
  };
  if (!actions.length) return [];

  const have = call(['label', 'list', '--json', 'name', '--limit', '200', ...R]);
  const names = new Set(JSON.parse(have || '[]').map((l) => l.name));
  for (const l of LABELS.filter((x) => !names.has(x.name))) call(['label', 'create', l.name, '--color', l.color, '--description', l.description, ...R]);

  const byId = new Map(plan.tickets.map((t) => [t.id, t]));
  const numbers = new Map();
  for (const i of state.issues) if (i.marker) numbers.set(i.marker.ticket, i.number);
  const v = plan.version;
  const done = [];

  for (const a of actions.filter((x) => x.type === 'create')) {
    const t = byId.get(a.ticket);
    const blockers = t.blockedBy.filter((b) => numbers.has(b)).map((b) => numbers.get(b));
    const args = ['issue', 'create', '--title', `${t.id}: ${t.title}`, '--label', LABEL_TICKET, '--body-file', '-', ...R];
    if (blockers.length) args.push('--blocked-by', blockers.join(','));
    const url = call(args, { input: renderIssue(t, { planVersion: v, specVersion, numbers }) });
    numbers.set(t.id, numberFromUrl(url));
    done.push({ ...a, issue: numbers.get(t.id), url });
  }

  // An update writes the new marker last: everything before it is safe to repeat, so a
  // failure part-way leaves the Issue stale and the next run finishes the job.
  for (const a of actions.filter((x) => x.type === 'update')) {
    const t = byId.get(a.ticket);
    const old = state.issues.find((i) => i.number === a.issue);
    const body = renderIssue(t, { planVersion: v, specVersion, numbers });
    const title = `${t.id}: ${t.title}`;
    const fields = changedFields(old.body, body, old.title, title);
    const what = fields.length ? fields.join(', ') : 'the entry';
    const link = links.compare(a.oldVersion);
    const marker = planSync.format({ ticket: t.id, planVersion: v });
    if (a.pr) {
      call(['pr', 'comment', String(a.pr.number), '--body-file', '-', ...R],
        { input: pipelineComment(marker, 'pipeline-sync', `Back to draft: Plan v${v} changed ${what}. \`/build\` will rework it.\n\nCompare: ${link}`) });
      if (!a.pr.isDraft) call(['pr', 'ready', String(a.pr.number), '--undo', ...R]);
    }
    call(['issue', 'comment', String(a.issue), '--body-file', '-', ...R], { input: pipelineComment(marker, 'pipeline-sync', `Plan v${v} changed ${what} of ${t.id}.\n\nCompare: ${link}`) });
    // Diff against the Issue's native links as GitHub holds them, not its old body.
    const want = t.blockedBy.filter((b) => numbers.has(b)).map((b) => numbers.get(b));
    const have = old.blockedBy || [];
    const add = want.filter((n) => !have.includes(n));
    const remove = have.filter((n) => !want.includes(n));
    if (add.length || remove.length) {
      const linkArgs = ['issue', 'edit', String(a.issue), ...R];
      if (add.length) linkArgs.push('--add-blocked-by', add.join(','));
      if (remove.length) linkArgs.push('--remove-blocked-by', remove.join(','));
      call(linkArgs);
    }
    call(['issue', 'edit', String(a.issue), '--title', title, '--body-file', '-', ...R], { input: body });
    done.push({ ...a, fields });
  }

  for (const a of actions.filter((x) => x.type === 'drop')) {
    const reason = a.reason || 'see the Plan Changelog';
    const result = { ...a };
    if (a.pr) {
      call(['pr', 'close', String(a.pr), '--comment', `${W}\n\nClosed by pipeline-sync: Plan v${v} drops ${a.ticket} (${reason}). The branch is kept, so this PR can be reopened. Plan: ${links.plan}`, ...R]);
      result.worktree = await pruneWorktree(a.ticket);
    }
    if (a.issue) call(['issue', 'close', String(a.issue), '--reason', 'not planned', '--comment', `${W}\n\nDropped in Plan v${v}: ${reason}. Plan: ${links.plan}`, ...R]);
    done.push(result);
  }

  for (const a of actions.filter((x) => x.type === 'clear-halt')) {
    call([a.target.type, 'comment', String(a.target.number), '--body-file', '-', ...R],
      { input: `${W}\n\nPlan v${v} settles this \`${a.kind}\` halt (${a.haltUrl}), so pipeline-sync removed the \`${LABEL_HALTED}\` label. Plan: ${links.plan}\n` });
    call([a.target.type, 'edit', String(a.target.number), '--remove-label', LABEL_HALTED, ...R]);
    done.push(a);
  }
  return done;
}
