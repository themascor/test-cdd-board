// GitHub reads for pipeline-status: one GraphQL query (Appendix A-19: about 1 s for
// 15 Tickets). Issues are matched by their plan-ticket marker, never by a label
// filter, because label search lags behind fresh Issues.

import { spawnSync } from 'node:child_process';
import { planTicket } from './markers.mjs';

const QUERY = `query($owner:String!,$name:String!){
  repository(owner:$owner,name:$name){
    issues(first:100, states:[OPEN,CLOSED], orderBy:{field:CREATED_AT,direction:ASC}){
      nodes{ number title state stateReason body labels(first:20){nodes{name}}
        comments(last:30){nodes{body createdAt url}} blockedBy(first:50){nodes{number}} }
    }
    defaultBranchRef{ name target{ ... on Commit{ history(first:10){ nodes{ oid committedDate
      statusCheckRollup{ contexts(first:50){ nodes{
        __typename
        ... on StatusContext{context state description targetUrl createdAt}
        ... on CheckRun{name conclusion status startedAt}}}}}}}}}
    pullRequests(first:100, states:[OPEN,CLOSED,MERGED], orderBy:{field:CREATED_AT,direction:ASC}){
      nodes{ number title state isDraft headRefName mergeable body url
        labels(first:20){nodes{name}}
        comments(last:50){nodes{body createdAt url}}
        latestReviews(first:20){nodes{state submittedAt}}
        commits(last:1){nodes{commit{oid committedDate
          statusCheckRollup{ state contexts(first:50){nodes{
            __typename
            ... on StatusContext{context state description targetUrl createdAt}
            ... on CheckRun{name conclusion status startedAt}}}}}}}
      }
    }
  }
}`;

const COMMITS_QUERY = `query($owner:String!,$name:String!,$number:Int!){
  repository(owner:$owner,name:$name){ pullRequest(number:$number){
    commits(first:250){ nodes{ commit{ oid message } } } } }
}`;

/** Run `gh` (with `input` on stdin, for `--body-file -`); returns {ok, stdout, error}. */
export function gh(args, { timeoutMs = 15000, input } = {}) {
  const r = spawnSync('gh', args, { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, input });
  if (r.error) return { ok: false, stdout: '', error: r.error.code === 'ETIMEDOUT' ? 'timed out' : r.error.message };
  if (r.status !== 0) return { ok: false, stdout: r.stdout, error: (r.stderr || '').trim() || `gh exited ${r.status}` };
  return { ok: true, stdout: r.stdout, error: null };
}

function graphql(query, vars, opts) {
  const args = ['api', 'graphql', '-f', `query=${query}`];
  for (const [k, v] of Object.entries(vars)) args.push(typeof v === 'number' ? '-F' : '-f', `${k}=${v}`);
  const r = gh(args, opts);
  if (!r.ok) return { ok: false, error: r.error };
  try {
    const json = JSON.parse(r.stdout);
    if (json.errors) return { ok: false, error: json.errors.map((e) => e.message).join('; ') };
    return { ok: true, data: json.data };
  } catch (e) {
    return { ok: false, error: `bad JSON from gh: ${e.message}` };
  }
}

function context(node) {
  if (node.__typename === 'StatusContext') {
    return { name: node.context, state: (node.state || '').toLowerCase(), description: node.description || '', url: node.targetUrl || '', at: node.createdAt || '' };
  }
  const conclusion = (node.conclusion || '').toLowerCase();
  // A check run with a conclusion has finished, even when GitHub still reports it
  // in progress (seen on a pr-title run left `in_progress` with `success`: B-76, §6.9).
  const done = node.status === 'COMPLETED' || Boolean(conclusion);
  const skipped = done && conclusion === 'skipped';
  const cancelled = done && conclusion === 'cancelled';
  return { name: node.name, state: !done ? 'pending' : ['success', 'neutral', 'skipped'].includes(conclusion) ? 'success' : 'failure', skipped, cancelled, description: '', url: '', at: node.startedAt || '' };
}

/**
 * One context per name, the latest completed one (a re-run job or a re-set status replaces
 * the older one; §6.9 Reading CI). A pending run never replaces a completed one, and a
 * skipped check run never replaces a real one, so neither can hide a red result.
 */
export function latestContexts(contexts) {
  const rank = (c) => (c.state === 'pending' ? 0 : c.skipped ? 1 : 2);
  const byName = new Map();
  for (const c of contexts) {
    const prev = byName.get(c.name);
    const replaces = !prev
      || rank(c) > rank(prev)
      || (rank(c) === rank(prev) && (c.at || '') >= (prev.at || ''));
    if (replaces) byName.set(c.name, c);
  }
  return [...byName.values()];
}

/** Normalize the GraphQL answer into {issues, prs}. Exported for tests. */
export function normalize(data) {
  const repo = data.repository;
  const labels = (n) => (n.labels?.nodes || []).map((l) => l.name);
  const comments = (n) => (n.comments?.nodes || []).map((c) => ({ body: c.body || '', createdAt: c.createdAt, url: c.url || '' }));
  const issues = (repo.issues?.nodes || []).map((n) => ({
    number: n.number,
    title: n.title,
    state: n.state,
    stateReason: n.stateReason || null,
    body: n.body || '',
    labels: labels(n),
    comments: comments(n),
    blockedBy: (n.blockedBy?.nodes || []).map((b) => b.number),
    marker: planTicket.parse(n.body || ''),
  }));
  const prs = (repo.pullRequests?.nodes || []).map((n) => {
    const head = n.commits?.nodes?.[0]?.commit;
    return {
      number: n.number,
      title: n.title,
      state: n.state,
      isDraft: Boolean(n.isDraft),
      headRefName: n.headRefName,
      mergeable: n.mergeable,
      body: n.body || '',
      url: n.url || '',
      labels: labels(n),
      comments: comments(n),
      reviews: (n.latestReviews?.nodes || []).map((r) => ({ state: r.state, submittedAt: r.submittedAt })),
      head: head
        ? { oid: head.oid, date: head.committedDate, contexts: latestContexts((head.statusCheckRollup?.contexts?.nodes || []).map(context)) }
        : null,
    };
  });
  const history = repo.defaultBranchRef?.target?.history?.nodes || [];
  const main = {
    branch: repo.defaultBranchRef?.name || 'main',
    commits: history.map((c) => ({ oid: c.oid, date: c.committedDate, contexts: latestContexts((c.statusCheckRollup?.contexts?.nodes || []).map(context)) })),
  };
  return { issues, prs, main };
}

/** Fetch Issues and PRs for owner/name. Returns {ok, issues, prs} or {ok:false, error}. */
export function fetchRepoState({ owner, name }, opts) {
  const r = graphql(QUERY, { owner, name }, opts);
  return r.ok ? { ok: true, ...normalize(r.data) } : r;
}

/** Commit messages of one PR (for the trailer check in the done check). */
export function fetchPrCommitMessages({ owner, name }, number, opts) {
  const r = graphql(COMMITS_QUERY, { owner, name, number }, opts);
  if (!r.ok) return r;
  return { ok: true, messages: (r.data.repository.pullRequest?.commits?.nodes || []).map((n) => ({ oid: n.commit.oid, message: n.commit.message })) };
}

// ---------- one Ticket's Issue and PRs ----------

/** The Ticket's Issue: the latest one whose plan-ticket marker names it. */
export function issueForTicket(state, id) {
  return state.issues.filter((i) => i.marker?.ticket === id).at(-1) || null;
}

/** The Ticket's PRs, matched on the `ticket/T-NN-` branch prefix (R-GIT-02). */
export function prsForTicket(state, id) {
  return state.prs.filter((p) => p.headRefName?.startsWith(`ticket/${id}-`));
}

/** The Ticket's open PR, or null. */
export function openPrForTicket(state, id) {
  return prsForTicket(state, id).filter((p) => p.state === 'OPEN').at(-1) || null;
}

/** `-R owner/name` for gh subcommands. */
export const repoArgs = (repo) => ['-R', `${repo.owner}/${repo.name}`];

/** The number at the end of an Issue or PR URL that gh prints. */
export function numberFromUrl(url) {
  const m = /\/(?:issues|pull)\/(\d+)/.exec(url || '');
  return m ? Number(m[1]) : null;
}
