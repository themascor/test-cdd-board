// Reader for specs/plan.md (Plan format: template-spec §6.2).

import { createHash } from 'node:crypto';
import { parseFrontMatter, approvalMatches } from './frontmatter.mjs';
import { lines, section, tableRows, unstrike, ids, AC_ID, TICKET_ID, REGION_ID } from './markdown.mjs';

export const REQUIRED_KEYS = ['Commit', 'Blocked by', 'Implements', 'Design Regions', 'Areas', 'Done when'];
export const KEY_ORDER = ['Commit', 'Blocked by', 'Implements', 'Design Regions', 'Areas', 'Seams', 'Done when', 'Notes', 'Follows', 'Fixes'];

const HEADING = /^###\s+(~~)?(T-\d{2,})(~~)?\s+·\s+(.+?)\s*$/;
// `- **Key:** value`, also `- **Key** (note): value` as the worked example writes it.
const KEY_LINE = /^- \*\*([^*:]+?)(?::\*\*|\*\*(?:\s*\([^)]*\))?:)\s?(.*)$/;

function parseTickets(body) {
  const text = section(body, 'Tickets');
  const all = lines(text);
  const tickets = [];
  for (let i = 0; i < all.length; i++) {
    const m = all[i].match(HEADING);
    if (!m) continue;
    let j = i + 1;
    while (j < all.length && !/^#{2,3}\s/.test(all[j])) j++;
    const blockLines = all.slice(i + 1, j);
    const keys = {};
    const keyLines = [];
    let current = null;
    for (const l of blockLines) {
      const k = l.match(KEY_LINE);
      if (k) {
        current = k[1].trim();
        keys[current] = k[2];
        keyLines.push(l);
        continue;
      }
      if (current && /^\s+\S/.test(l)) {
        keys[current] += '\n' + l;
        keyLines.push(l);
        continue;
      }
      current = null;
    }
    const id = m[2];
    const dropped = Boolean(m[1]);
    // A dropped heading: `### ~~T-NN · <title>~~ <reason>` or `### ~~T-NN~~ · ~~<title>~~ <reason>` (§6.2).
    const struck = dropped ? /^(.*?)~~\s*(.*)$/.exec(m[4].replace(/^~~/, '')) : null;
    const title = unstrike(struck ? struck[1] : m[4]).trim();
    const dropReason = struck ? struck[2].replace(/^[\s:—–-]+/, '').trim() : '';
    tickets.push({
      id,
      number: Number(id.slice(2)),
      title,
      dropped,
      dropReason,
      heading: all[i],
      keys,
      commit: (keys['Commit'] || '').replace(/`/g, '').trim(),
      blockedBy: ids(keys['Blocked by'] || '', TICKET_ID),
      implements: ids(keys['Implements'] || '', AC_ID),
      designRegions: ids(keys['Design Regions'] || '', REGION_ID),
      areas: (keys['Areas'] || '').split(',').map((a) => a.replace(/`/g, '').trim()).filter(Boolean),
      follows: ids(keys['Follows'] || '', TICKET_ID)[0] || null,
      // `Fixes: main at <sha7>`: a fix Ticket for a red main (R-PLAN-14, R-STATE-22).
      fixes: /^\s*`?main\b/.test(keys['Fixes'] || '') ? (keys['Fixes'] || '').replace(/`/g, '').trim() : null,
      hash: entryHash(all[i], keyLines),
    });
  }
  return tickets;
}

/**
 * The Plan-entry hash (template-spec RT-02): the first 12 hex digits of sha256
 * over the heading and key list, trailing whitespace stripped, `\n` endings.
 */
export function entryHash(heading, keyLines) {
  const normalized = [heading, ...keyLines].map((l) => l.replace(/\s+$/, '')).join('\n');
  return createHash('sha256').update(normalized, 'utf8').digest('hex').slice(0, 12);
}

function parseWaves(body) {
  const waves = [];
  for (const line of lines(section(body, 'Build order'))) {
    const m = line.match(/^- \*\*Wave (\d+):\*\*\s*(.*)$/);
    if (m) waves.push({ n: Number(m[1]), tickets: ids(m[2], TICKET_ID) });
  }
  return waves;
}

function parseGaps(body) {
  const out = [];
  for (const line of lines(section(body, 'Spec gaps'))) {
    const m = line.match(/^###\s+(G-\d{2,}):\s*(.*?)\s*·\s*`([a-z]+)`(.*)$/);
    if (!m) continue;
    const dec = /(DEC-\d{2,})/.exec(m[4]);
    out.push({ id: m[1], title: m[2], status: m[3], dec: dec ? dec[1] : null });
  }
  return out;
}

function parseChangelog(body) {
  return tableRows(section(body, 'Changelog'))
    .filter((c) => c.length >= 4)
    .map((c) => ({ version: c[0].trim(), date: c[1], spec: c[2], change: c[3], tickets: ids(c[3], TICKET_ID) }));
}

function parseAds(body) {
  const out = [];
  for (const line of lines(section(body, 'Architecture decisions'))) {
    const m = line.match(/^-\s+(~~)?\*\*(AD-\d{2,})\*\*\s*(?:\(([^)]*)\))?:?\s*(.*)$/);
    if (m) out.push({ id: m[2], origin: m[3] || '', text: unstrike(m[4]), live: !m[1] });
  }
  return out;
}

/** Parse a Plan document. */
export function parsePlan(text) {
  const { data, body, raw, hasFrontMatter } = parseFrontMatter(text);
  return {
    data,
    raw,
    body,
    hasFrontMatter,
    version: data.version || '',
    status: data.status || '',
    specVersion: data.spec_version || '',
    tickets: parseTickets(body),
    waves: parseWaves(body),
    gaps: parseGaps(body),
    changelog: parseChangelog(body),
    ads: parseAds(body),
  };
}

/** Tickets that aren't dropped. */
export function liveTickets(plan) {
  return plan.tickets.filter((t) => !t.dropped);
}

/** Open Spec Gaps. */
export function openGaps(plan) {
  return plan.gaps.filter((g) => g.status === 'open');
}

/** The Plan Gate rule (R-STATE-09): approval matches and spec_version is current. */
export function planApproved(plan, specVersion) {
  return approvalMatches(plan.data) && plan.specVersion === String(specVersion);
}

/** A `Blocked by` cycle as a list of IDs, or null (R-STATE-10). */
export function findCycle(tickets) {
  const byId = new Map(tickets.map((t) => [t.id, t]));
  const state = new Map(); // 1 visiting, 2 done
  const stack = [];
  function visit(id) {
    if (state.get(id) === 2) return null;
    if (state.get(id) === 1) return stack.slice(stack.indexOf(id)).concat(id);
    state.set(id, 1);
    stack.push(id);
    for (const b of byId.get(id)?.blockedBy || []) {
      if (!byId.has(b)) continue;
      const c = visit(b);
      if (c) return c;
    }
    stack.pop();
    state.set(id, 2);
    return null;
  }
  for (const t of tickets) {
    const c = visit(t.id);
    if (c) return c;
  }
  return null;
}

/** Waves re-derived from `Blocked by` over live Tickets: [{n, tickets}] (R-STATE-10). */
export function deriveWaves(tickets) {
  const live = tickets.filter((t) => !t.dropped);
  const byId = new Map(live.map((t) => [t.id, t]));
  const memo = new Map();
  function wave(id, seen = new Set()) {
    if (memo.has(id)) return memo.get(id);
    if (seen.has(id)) throw new Error(`cycle at ${id}`);
    seen.add(id);
    const blockers = (byId.get(id)?.blockedBy || []).filter((b) => byId.has(b));
    const w = blockers.length ? 1 + Math.max(...blockers.map((b) => wave(b, seen))) : 1;
    memo.set(id, w);
    return w;
  }
  const groups = new Map();
  for (const t of live) {
    const w = wave(t.id);
    if (!groups.has(w)) groups.set(w, []);
    groups.get(w).push(t.id);
  }
  return [...groups.keys()].sort((a, b) => a - b).map((n) => ({
    n,
    tickets: groups.get(n).sort((a, b) => Number(a.slice(2)) - Number(b.slice(2))),
  }));
}

/** True when the written waves list equals the derived one. */
export function wavesMatch(written, derived) {
  const norm = (ws) => JSON.stringify(ws.map((w) => [w.n, [...w.tickets].sort()]));
  return norm(written) === norm(derived);
}

/** The T-NN IDs the Changelog row for `version` names (§6.2). */
export function ticketsNamedIn(plan, version = plan.version) {
  return plan.changelog.find((r) => r.version === String(version))?.tickets || [];
}

/**
 * True when the current Plan settles a `spec` or `plan` halt (R-SYNC-07): the halt
 * came before this Plan version was written, and its Changelog row names the Ticket.
 */
export function haltSettledByPlan(plan, ticket, halt, planTime) {
  if (!halt || (halt.kind !== 'spec' && halt.kind !== 'plan')) return false;
  if (!planTime || !(halt.createdAt < planTime)) return false;
  return ticketsNamedIn(plan).includes(ticket);
}
