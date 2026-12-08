// Reader for specs/spec.md (Spec format: template-spec §6.1).

import { parseFrontMatter, approvalMatches } from './frontmatter.mjs';
import { lines, section, tableRows, unstrike, isStruck, ids, AC_ID } from './markdown.mjs';

const VERIFY = new Set(['unit', 'e2e', 'visual', 'token', 'lint', 'ci', 'review']);

/** Parse Verify text such as "e2e (axe), review" into known kinds. */
export function parseVerify(text) {
  return text
    .split(',')
    .map((v) => v.trim().split(/\s+/)[0].toLowerCase())
    .filter((v) => VERIFY.has(v));
}

function parseAcs(body) {
  const text = section(body, 'Requirements');
  const acs = [];
  for (const c of tableRows(text)) {
    const first = c[0] || '';
    const id = ids(first, AC_ID)[0];
    if (!id || ids(first, AC_ID).length !== 1) continue;
    const criterion = c[1] || '';
    const struck = isStruck(first);
    const superseded = /superseded by\s+(AC-[A-Z0-9]+-\d{2,})/i.exec(criterion);
    acs.push({
      id,
      criterion: unstrike(criterion),
      verifyText: c[2] || '',
      verify: parseVerify(c[2] || ''),
      source: c[3] || '',
      dropped: struck && !superseded,
      supersededBy: superseded ? superseded[1] : null,
      live: !struck,
    });
  }
  return acs;
}

function parseQuestions(body) {
  const text = section(body, 'Open questions');
  const out = [];
  const all = lines(text);
  for (let i = 0; i < all.length; i++) {
    const m = all[i].match(/^###\s+(Q-\d{2,}):\s*(.*?)\s*·\s*`([a-z]+)`(.*)$/);
    if (!m) continue;
    let j = i + 1;
    while (j < all.length && !/^#{2,3}\s/.test(all[j])) j++;
    const block = all.slice(i + 1, j).join('\n');
    const answer = /\*\*Answer:\*\*[ \t]*(.*)/.exec(block);
    const source = /^Source:\s*(.+)$/m.exec(block);
    out.push({
      id: m[1],
      title: m[2],
      status: m[3],
      tail: m[4].trim(),
      answer: answer ? answer[1].trim() : '',
      source: source ? source[1].trim() : '',
    });
  }
  return out;
}

function parseDecisions(body) {
  const text = section(body, 'Decisions');
  const out = [];
  for (const line of lines(text)) {
    const m = line.match(/^-\s+(~~)?\*\*(DEC-\d{2,})\*\*\s*(?:\(([^)]*)\))?:?\s*(.*)$/);
    if (!m) continue;
    const superseded = /superseded by\s+(DEC-\d{2,})/i.exec(line);
    out.push({
      id: m[2],
      origin: m[3] || '',
      text: unstrike(m[4]),
      supersededBy: superseded ? superseded[1] : null,
      live: !m[1],
    });
  }
  return out;
}

function parseCoverage(body) {
  return tableRows(section(body, 'Brief coverage')).map((c) => ({ item: c[0] || '', coveredBy: c[1] || '' }));
}

/** Parse a Spec document. */
export function parseSpec(text) {
  const { data, body, raw, hasFrontMatter } = parseFrontMatter(text);
  const brief = Array.isArray(data.brief) ? data.brief.map((b) => ({ path: b.path || '', sha256: b.sha256 || '' })) : [];
  return {
    data,
    raw,
    body,
    hasFrontMatter,
    version: data.version || '',
    status: data.status || '',
    brief,
    acs: parseAcs(body),
    questions: parseQuestions(body),
    decisions: parseDecisions(body),
    coverage: parseCoverage(body),
  };
}

/** Open questions, counted from the Q-NN headings in the body (R-STATE-07). */
export function openQuestions(spec) {
  return spec.questions.filter((q) => q.status === 'open');
}

/** The Spec Gate rule (R-STATE-09): approval matches the version and no question is open. */
export function specApproved(spec) {
  return approvalMatches(spec.data) && openQuestions(spec).length === 0;
}

/** ACs that still count: neither dropped nor superseded. */
export function liveAcs(spec) {
  return spec.acs.filter((a) => a.live);
}

/** IDs of ACs that are superseded or dropped (for stale-citation checks). */
export function retiredAcIds(spec) {
  return spec.acs.filter((a) => !a.live).map((a) => a.id);
}

/** Agent-made Decisions, listed at the Spec Gate (R-SPEC-06). */
export function agentDecisions(spec) {
  return spec.decisions.filter((d) => d.live && /^agent\b/i.test(d.origin));
}

/** Problems that fail the /spec exit check other than Brief hashes (R-STATE-08). */
export function specExitProblems(spec) {
  const problems = [];
  if (spec.brief.length === 0) problems.push('no Brief files listed in front matter');
  for (const b of spec.brief) if (!/^[0-9a-f]{64}$/.test(b.sha256)) problems.push(`no sha256 for ${b.path}`);
  for (const row of spec.coverage) if (!row.coveredBy.trim()) problems.push(`empty Brief coverage row: ${row.item}`);
  for (const ac of liveAcs(spec)) {
    if (ac.verify.length === 0) problems.push(`${ac.id} has no Verify`);
    if (!ac.source.trim()) problems.push(`${ac.id} has no Source`);
  }
  const open = openQuestions(spec).length;
  if (open) problems.push(`${open} open questions`);
  if (spec.status !== 'in-review' && spec.status !== 'approved') problems.push(`status is ${spec.status || 'missing'}, not in-review`);
  return problems;
}
