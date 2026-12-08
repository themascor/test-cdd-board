// report check (Stop in each agent's front matter, which runs as SubagentStop;
// template-spec R-HOOK-09, R-HOOK-10). Usage:
//   node report-check.mjs scaffolder|implementer|reviewer [--skills a,b,c]
// Without the agent argument it takes the agent from the input's agent_type.
// Blocks an agent from finishing until its report block is valid and its work is
// recorded. A second block in a row (stop_hook_active) lets it go; /build sees the gap.

import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { isMain, readHookInput, block, projectDir, lastAssistantMessage } from '../pipeline/lib/hookio.mjs';
import { worktreePorts, listening } from '../pipeline/lib/ports.mjs';
import { reportLine, AGENT_KINDS, pipelineReview, reviewerStatus, STATUS_CONTEXT } from '../pipeline/lib/markers.mjs';

const BUILDERS = new Set(['scaffolder', 'implementer']);

const git = (args, cwd) => {
  const r = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { cwd, encoding: 'utf8' });
  return { ok: r.status === 0, out: (r.stdout || '').trim() };
};

/** Problems with the report block itself (pure; exported for tests). */
export function reportProblems(agent, message, { skills = null } = {}) {
  const problems = [];
  const builder = BUILDERS.has(agent);
  const first = builder ? reportLine.builder.exec(message) : reportLine.reviewer.exec(message);
  if (!first) {
    problems.push(builder
      ? 'End with the report block. Its first line is: Ticket: T-NN · PR: #N · Result: done | blocked'
      : 'End with the report block. Its first line is: Ticket: T-NN · PR: #N · Verdict: pass | changes');
    return { problems, report: null };
  }
  const report = { ticket: first[1], pr: Number(first[2]), result: first[3] };
  if (builder) {
    if (!/^Implements: .+$/m.test(message)) problems.push('Add the line "Implements: AC-…, AC-…" after the first line.');
    if (report.result === 'blocked') {
      const b = reportLine.blockedOn.exec(message);
      if (!b || !AGENT_KINDS.includes(b[1])) problems.push(`A blocked report needs "Blocked on: <kind>: <one line>", with kind one of ${AGENT_KINDS.join(', ')}.`);
      else report.blockedOn = { kind: b[1], text: b[2] };
    }
    const needs = reportLine.needsFromYou.exec(message);
    if (needs && report.result !== 'done') problems.push('"Needs from you:" belongs only in a done report. A blocked builder names missing outside setup in "Blocked on: env: …".');
    else if (needs) report.needsFromYou = needs[1].trim();
  } else {
    const r = /^Review: (\S+)$/m.exec(message);
    if (!r) problems.push('Add the line "Review: <URL of this round\'s pipeline-review comment>".');
    else report.reviewUrl = r[1];
  }
  if (skills) {
    const line = reportLine.skills.exec(message);
    const got = line ? line[1].split(',').map((s) => s.trim()).filter(Boolean).sort() : [];
    const want = [...skills].sort();
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`Start the report with "Skills: ${want.join(', ')}", listing the skills you loaded.`);
  }
  return { problems, report };
}

/** True when the blocked report declares WIP that doesn't type-check (R-AGENT-12). */
export function declaresUntypedWip(report) {
  return report?.result === 'blocked' && /(doesn't|does not|won't|will not) type-?check/i.test(report.blockedOn?.text || '');
}

export { worktreePorts, listening };

/** Problems with a builder's worktree: uncommitted or unpushed work, busy ports. */
export async function worktreeProblems(root, report) {
  const wt = join(root, '.claude', 'worktrees', report.ticket);
  const problems = [];
  const status = git(['status', '--porcelain'], wt);
  if (!status.ok) return [`Can't read the worktree ${wt}. Report from the worktree /build gave you.`];
  if (status.out && !declaresUntypedWip(report)) {
    problems.push(report.result === 'blocked'
      ? 'The worktree has uncommitted changes. Commit them as "wip: <what>" (they must type-check) and push, or say in Blocked on that the WIP doesn\'t type-check.'
      : 'The worktree has uncommitted changes. Commit and push them before reporting done.');
  }
  const ahead = git(['rev-list', '--count', '@{upstream}..HEAD'], wt);
  if (!ahead.ok) problems.push('The branch has no upstream. Push it with `git push -u origin HEAD`.');
  else if (Number(ahead.out) > 0) problems.push(`${ahead.out} commit(s) are not pushed. Run \`git push\`.`);
  for (const port of worktreePorts(wt)) {
    if (await listening(port)) problems.push(`Something still listens on port ${port}. Stop every server you started before reporting.`);
  }
  return problems;
}

/** Problems with the reviewer's record: this round's comment and the status on the head. */
export function reviewerRecordProblems(report, ghJson) {
  const pr = ghJson(['pr', 'view', String(report.pr), '--json', 'headRefOid,comments,url']);
  if (!pr) return ['Can\'t read the PR with gh. Record the review with `node .claude/pipeline/ticket-mark.mjs review` and report again.'];
  const problems = [];
  const comments = (pr.comments || []).map((c) => ({ ...pipelineReview.parse(c.body), url: c.url })).filter((c) => c.ticket === report.ticket);
  const latest = comments.at(-1);
  if (!latest) problems.push('This round\'s pipeline-review comment is missing. Record it with `node .claude/pipeline/ticket-mark.mjs review`.');
  else if (report.reviewUrl && latest.url && latest.url !== report.reviewUrl) problems.push(`The Review line should point at this round's comment: ${latest.url}`);
  const repo = /github\.com\/([^/]+\/[^/]+)\/pull\//.exec(pr.url || '')?.[1];
  const statuses = repo ? ghJson(['api', `repos/${repo}/commits/${pr.headRefOid}/status`]) : null;
  const s = statuses?.statuses?.find((x) => x.context === STATUS_CONTEXT);
  const parsed = s ? reviewerStatus.parse(s.description) : null;
  if (!parsed || parsed.ticket !== report.ticket) problems.push(`${STATUS_CONTEXT} isn't set on the PR's head commit. Record it with \`node .claude/pipeline/ticket-mark.mjs review\`.`);
  else if (latest && parsed.round !== latest.round) problems.push(`${STATUS_CONTEXT} is for round ${parsed.round}, but the latest review comment is round ${latest.round}.`);
  return problems;
}

function ghJson(args) {
  const r = spawnSync('gh', args, { encoding: 'utf8', timeout: 20000 });
  if (r.status !== 0) return null;
  try { return JSON.parse(r.stdout); } catch { return null; }
}

/**
 * The agent the check runs for: the argument its front matter passes, else the hook
 * input's `agent_type`, for a SubagentStop hook registered in settings.json (B-12).
 * Null for any other agent, which the check leaves alone.
 */
export function agentOf(argv, input) {
  const arg = argv[2] && !argv[2].startsWith('--') ? argv[2] : null;
  const agent = arg || input?.agent_type || null;
  return ['scaffolder', 'implementer', 'reviewer'].includes(agent) ? agent : null;
}

async function main() {
  const skillsAt = process.argv.indexOf('--skills');
  const skills = skillsAt > 0 ? (process.argv[skillsAt + 1] || '').split(',').filter(Boolean) : null;
  const input = await readHookInput();
  const agent = agentOf(process.argv, input);
  if (!agent || input.stop_hook_active) return;
  const message = lastAssistantMessage(input);
  const { problems, report } = reportProblems(agent, message, { skills });
  if (report && !problems.length) {
    if (BUILDERS.has(agent)) problems.push(...await worktreeProblems(projectDir(input), report));
    else problems.push(...reviewerRecordProblems(report, ghJson));
  }
  if (problems.length) block(`report check: not finished yet.\n- ${problems.join('\n- ')}`);
}

if (isMain(import.meta.url)) await main();
