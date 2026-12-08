// Small markdown readers shared by the Spec and Plan parsers.

/** Normalize line endings and return lines. */
export function lines(text) {
  return text.replace(/\r\n/g, '\n').split('\n');
}

/** Lines outside fenced code blocks, with their 0-based index. */
export function proseLines(text) {
  const out = [];
  let inFence = false;
  lines(text).forEach((line, i) => {
    if (/^\s*```/.test(line)) { inFence = !inFence; return; }
    if (!inFence) out.push({ line, i });
  });
  return out;
}

/**
 * The body of the level-2 section whose title matches `title`
 * (case-insensitive, ignoring a leading "N." number). Empty string when absent.
 */
export function section(text, title) {
  const want = title.toLowerCase();
  const all = lines(text);
  let start = -1;
  let inFence = false;
  for (let i = 0; i < all.length; i++) {
    const l = all[i];
    if (/^\s*```/.test(l)) inFence = !inFence;
    if (inFence) continue;
    const m = l.match(/^##\s+(?:\d+(?:\.\d+)*\.?\s+)?(.+?)\s*$/);
    if (m && !l.startsWith('###')) {
      if (start !== -1) return all.slice(start, i).join('\n');
      if (m[1].toLowerCase().startsWith(want)) start = i + 1;
    }
  }
  return start === -1 ? '' : all.slice(start).join('\n');
}

/** Split a markdown table row into trimmed cells; honours `\|`. */
export function cells(row) {
  const t = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  const out = [];
  let cur = '';
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\\' && t[i + 1] === '|') { cur += '|'; i++; continue; }
    if (t[i] === '|') { out.push(cur.trim()); cur = ''; continue; }
    cur += t[i];
  }
  out.push(cur.trim());
  return out;
}

/** Table data rows (header and separator skipped) found in `text`. */
export function tableRows(text) {
  const rows = [];
  let seenSeparator = false;
  for (const { line } of proseLines(text)) {
    if (!line.trim().startsWith('|')) { seenSeparator = false; continue; }
    if (/^\s*\|[\s:|-]+\|\s*$/.test(line)) { seenSeparator = true; continue; }
    if (seenSeparator) rows.push(cells(line));
  }
  return rows;
}

/** Remove `~~` strike-through markers. */
export function unstrike(s) {
  return s.replace(/~~/g, '');
}

/** True when the text opens with a strike-through. */
export function isStruck(s) {
  return /^\s*~~/.test(s);
}

/** All IDs matching `re` (a global regex) in `s`, in order, unique. */
export function ids(s, re) {
  return [...new Set([...s.matchAll(re)].map((m) => m[0]))];
}

export const AC_ID = /AC-[A-Z0-9]+-\d{2,}/g;
export const TICKET_ID = /T-\d{2,}/g;
export const REGION_ID = /D-[A-Z0-9]+\.[a-z0-9-]+/g;
