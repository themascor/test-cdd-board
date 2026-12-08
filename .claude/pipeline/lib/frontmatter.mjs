// Front matter for specs/spec.md and specs/plan.md.
// Parses only the shapes those files use: top-level scalars, one-level maps
// (`approval:`), and lists of one-level maps (`brief:`). Every scalar stays a
// string, so `version: 0.10` is never read as 0.1.

const FENCE = '---';

/** Split a document into its front matter text and body. */
export function splitFrontMatter(text) {
  const src = text.replace(/\r\n/g, '\n');
  if (!src.startsWith(FENCE + '\n')) return { raw: '', body: src, hasFrontMatter: false };
  const end = src.indexOf('\n' + FENCE + '\n', FENCE.length);
  const endAtEof = src.endsWith('\n' + FENCE) ? src.length - FENCE.length - 1 : -1;
  const stop = end !== -1 ? end : endAtEof;
  if (stop === -1) return { raw: '', body: src, hasFrontMatter: false };
  const raw = src.slice(FENCE.length + 1, stop + 1);
  const body = src.slice(stop + 1 + FENCE.length + 1);
  return { raw, body, hasFrontMatter: true };
}

function stripComment(line) {
  // A comment starts at `#` preceded by whitespace (or at column 0).
  const m = line.match(/(^|\s)#/);
  return m ? line.slice(0, m.index).trimEnd() : line.trimEnd();
}

function scalar(v) {
  let s = v.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1);
  return s;
}

/** Parse front matter text into a plain object. */
export function parseFrontMatterText(raw) {
  const data = {};
  let parentKey = null; // key whose value is a map or list being filled
  let listItem = null;
  for (const original of raw.split('\n')) {
    const line = stripComment(original);
    if (!line.trim()) continue;
    const indent = line.length - line.trimStart().length;
    const text = line.trim();
    if (indent === 0) {
      const m = text.match(/^([A-Za-z_][\w-]*):(.*)$/);
      if (!m) continue;
      const [, key, rest] = m;
      if (rest.trim() === '') {
        data[key] = null; // decided by the first child line
        parentKey = key;
      } else {
        data[key] = scalar(rest);
        parentKey = null;
      }
      listItem = null;
      continue;
    }
    if (!parentKey) continue;
    if (text.startsWith('- ')) {
      if (!Array.isArray(data[parentKey])) data[parentKey] = [];
      listItem = {};
      data[parentKey].push(listItem);
      const m = text.slice(2).match(/^([A-Za-z_][\w-]*):(.*)$/);
      if (m) listItem[m[1]] = scalar(m[2]);
      continue;
    }
    const m = text.match(/^([A-Za-z_][\w-]*):(.*)$/);
    if (!m) continue;
    if (listItem && Array.isArray(data[parentKey])) {
      listItem[m[1]] = scalar(m[2]);
    } else {
      if (data[parentKey] === null) data[parentKey] = {};
      data[parentKey][m[1]] = scalar(m[2]);
    }
  }
  return data;
}

/** Parse a whole document: `{ data, body, raw, hasFrontMatter }`. */
export function parseFrontMatter(text) {
  const { raw, body, hasFrontMatter } = splitFrontMatter(text);
  return { data: hasFrontMatter ? parseFrontMatterText(raw) : {}, body, raw, hasFrontMatter };
}

/** The `approval` block's three values, empty strings when unset. */
export function approvalOf(data) {
  const a = (data && data.approval) || {};
  return {
    approved_by: a.approved_by || '',
    approved_at: a.approved_at || '',
    approved_version: a.approved_version || '',
  };
}

/** True when the approval names the current version (R-STATE-09, first half). */
export function approvalMatches(data) {
  const { approved_version } = approvalOf(data);
  return approved_version !== '' && approved_version === String(data.version ?? '');
}
