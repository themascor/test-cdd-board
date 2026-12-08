// The ac-trace check (template-spec §6.9; R-DONE-02, R-DONE-03): every AC a PR
// implements whose Verify needs a test has a test name citing it. The test-name index
// is lib/local.mjs `testNameIndex`, the same one the done check uses.

import { implementsOf } from './markers.mjs';

export const TESTED_KINDS = ['unit', 'e2e', 'visual', 'token'];

/** Check a PR body against the Spec and a test-name index. Returns {ok, rows, problems, notes}. */
export function acTrace({ body, spec, index }) {
  const impl = implementsOf(body);
  const problems = [];
  const notes = [];
  const rows = [];
  if (!impl.found) return { ok: false, rows, notes, problems: ['the PR body has no "Implements:" line (section 3 of the PR template)'] };
  if (impl.none) return { ok: true, rows, problems, notes: ['Implements: none, so there is nothing to trace'] };
  if (!impl.ids.length) return { ok: false, rows, notes, problems: ['the "Implements:" line names no AC ID (write "Implements: none" if it implements none)'] };
  const byId = new Map(spec.acs.map((a) => [a.id, a]));
  for (const id of impl.ids) {
    const ac = byId.get(id);
    if (!ac) { problems.push(`${id} is not in the Spec`); rows.push({ id, status: 'unknown' }); continue; }
    if (!ac.live) {
      problems.push(ac.supersededBy ? `${id} is superseded by ${ac.supersededBy}` : `${id} is dropped from the Spec`);
      rows.push({ id, status: 'retired' });
      continue;
    }
    const needed = ac.verify.filter((k) => TESTED_KINDS.includes(k));
    const cited = index.get(id) || [];
    if (!needed.length) { rows.push({ id, verify: ac.verify, status: 'no test needed', tests: cited.length }); continue; }
    if (!cited.length) {
      problems.push(`${id} (Verify: ${ac.verifyText}) has no test name citing it`);
      rows.push({ id, verify: ac.verify, status: 'missing', tests: 0 });
    } else rows.push({ id, verify: ac.verify, status: 'cited', tests: cited.length, files: [...new Set(cited.map((c) => c.file))] });
  }
  return { ok: problems.length === 0, rows, problems, notes };
}

/** A markdown report for the job log and the step summary. */
export function acTraceReport(result) {
  const out = ['### ac-trace', ''];
  if (result.rows.length) {
    out.push('| AC | Verify | Tests | Status |', '|---|---|---|---|');
    for (const r of result.rows) out.push(`| ${r.id} | ${(r.verify || []).join(', ')} | ${r.files ? r.files.join(', ') : r.tests ?? ''} | ${r.status} |`);
    out.push('');
  }
  for (const n of result.notes) out.push(`- ${n}`);
  for (const p of result.problems) out.push(`- ❌ ${p}`);
  out.push('', result.ok ? 'Result: pass' : 'Result: fail');
  return out.join('\n') + '\n';
}
