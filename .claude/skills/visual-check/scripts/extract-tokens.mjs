#!/usr/bin/env node
// extract-tokens: exact colours, radii and rectangles from a design's SVG source, for the
// Spec's Design tokens table, and each text colour on its background with their WCAG
// contrast ratio, for /spec's accessibility check (template-spec R-SKILL-04, R-SPEC-18).
// Zero dependencies.
//   node .claude/skills/visual-check/scripts/extract-tokens.mjs specs/DASHBOARD.svg
//   node .claude/skills/visual-check/scripts/extract-tokens.mjs specs/DASHBOARD.svg --crop 137,180,1036,551
//   node .claude/skills/visual-check/scripts/extract-tokens.mjs --region D-DASH.work-queue   (crop from specs/spec.md)
// Options: --json (machine output), --rects N (how many rectangles to list, default 40).
// Coordinates are design coordinates (the SVG's user units). Elements under a transform
// other than a translation are counted for colours but get no position.

import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

const SKIP = new Set(['defs', 'clipPath', 'mask', 'filter', 'pattern', 'linearGradient', 'radialGradient', 'symbol', 'style', 'title', 'desc', 'metadata']);
const SHAPES = new Set(['rect', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

/** Attributes of one tag's attribute text, with `style` declarations merged in. */
export function attributes(text) {
  const out = {};
  for (const m of text.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) out[m[1]] = m[2] ?? m[3];
  if (out.style) {
    for (const decl of out.style.split(';')) {
      const i = decl.indexOf(':');
      if (i > 0) out[decl.slice(0, i).trim()] = decl.slice(i + 1).trim();
    }
  }
  return out;
}

/** `#abc`, `#AABBCC`, `rgb(…)` or a few names as `#RRGGBB`; `url(#…)` as `gradient`; null for none. */
export function normalizeColor(value) {
  if (!value) return null;
  const v = value.trim();
  if (v === 'none' || v === 'transparent' || v === 'currentColor' || v === 'inherit') return null;
  if (v.startsWith('url(')) return 'gradient';
  let m = /^#([0-9a-f]{3})$/i.exec(v);
  if (m) return '#' + m[1].split('').map((c) => c + c).join('').toUpperCase();
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(v);
  if (m) return '#' + m[1].toUpperCase();
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(v);
  if (m) return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
  const named = { white: '#FFFFFF', black: '#000000' }[v.toLowerCase()];
  return named || null;
}

/** The translation of a transform list, or null when it also scales, rotates or skews. */
export function translationOf(transform) {
  if (!transform) return { x: 0, y: 0 };
  let x = 0, y = 0;
  for (const m of transform.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const n = m[2].split(/[\s,]+/).filter(Boolean).map(Number);
    if (m[1] === 'translate') { x += n[0] || 0; y += n[1] || 0; }
    else if (m[1] === 'matrix' && n[0] === 1 && n[1] === 0 && n[2] === 0 && n[3] === 1) { x += n[4] || 0; y += n[5] || 0; }
    else return null;
  }
  return { x, y };
}

/** Bounding box of a path's `d` (control points included, so it may over-cover curves). */
export function pathBox(d) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  let i = 0, cx = 0, cy = 0, sx = 0, sy = 0, cmd = null;
  const xs = [], ys = [];
  const num = () => Number(tokens[i++]);
  const add = (x, y) => { xs.push(x); ys.push(y); };
  const arity = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    if (!cmd) break;
    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    if (up === 'Z') { cx = sx; cy = sy; cmd = null; continue; }
    if (!(up in arity) || i + arity[up] > tokens.length || /[a-zA-Z]/.test(tokens[i])) { if (!(up in arity)) break; continue; }
    const ox = rel ? cx : 0, oy = rel ? cy : 0;
    if (up === 'H') { cx = ox + num(); add(cx, cy); continue; }
    if (up === 'V') { cy = oy + num(); add(cx, cy); continue; }
    if (up === 'A') { i += 5; cx = ox + num(); cy = oy + num(); add(cx, cy); continue; }
    const vals = Array.from({ length: arity[up] }, num);
    for (let k = 0; k < vals.length; k += 2) add(ox + vals[k], oy + vals[k + 1]);
    cx = ox + vals[vals.length - 2];
    cy = oy + vals[vals.length - 1];
    if (up === 'M') { sx = cx; sy = cy; cmd = rel ? 'l' : 'L'; }
  }
  if (!xs.length) return null;
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function shapeBox(tag, a) {
  const n = (k) => Number(a[k] || 0);
  switch (tag) {
    case 'rect': return { x: n('x'), y: n('y'), w: n('width'), h: n('height') };
    case 'circle': return { x: n('cx') - n('r'), y: n('cy') - n('r'), w: 2 * n('r'), h: 2 * n('r') };
    case 'ellipse': return { x: n('cx') - n('rx'), y: n('cy') - n('ry'), w: 2 * n('rx'), h: 2 * n('ry') };
    case 'line': return { x: Math.min(n('x1'), n('x2')), y: Math.min(n('y1'), n('y2')), w: Math.abs(n('x2') - n('x1')), h: Math.abs(n('y2') - n('y1')) };
    case 'path': return a.d ? pathBox(a.d) : null;
    case 'polyline': case 'polygon': return a.points ? pathBox('M' + a.points) : null;
    default: return null;
  }
}

const intersects = (b, c) => b && b.x < c.x + c.w && b.x + b.w > c.x && b.y < c.y + c.h && b.y + b.h > c.y;
const round = (v) => Math.round(v * 100) / 100;

/** Every drawn shape of an SVG: tag, box (design coordinates, or null), fill, stroke, opacities, rx. */
export function shapes(svg) {
  const out = [];
  const stack = []; // { tag, dx, dy, skip, fill, stroke }
  const top = () => stack[stack.length - 1] || { dx: 0, dy: 0, skip: false, positioned: true };
  for (const m of svg.matchAll(/<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, attrText, selfClosing] = m;
    if (closing) { while (stack.length && stack.pop().tag !== tag) { /* unwind */ } continue; }
    const a = attributes(attrText);
    const parent = top();
    const t = translationOf(a.transform);
    const frame = {
      tag,
      dx: parent.dx + (t ? t.x : 0),
      dy: parent.dy + (t ? t.y : 0),
      positioned: parent.positioned && Boolean(t),
      skip: parent.skip || SKIP.has(tag),
      filtered: parent.filtered || Boolean(a.filter),
      fill: a.fill ?? parent.fill,
      stroke: a.stroke ?? parent.stroke,
    };
    if (!frame.skip && SHAPES.has(tag)) {
      const raw = shapeBox(tag, a);
      const box = raw && frame.positioned ? { x: round(raw.x + frame.dx), y: round(raw.y + frame.dy), w: round(raw.w), h: round(raw.h) } : null;
      out.push({
        tag, box,
        fill: normalizeColor(frame.fill ?? (tag === 'line' ? null : '#000000')),
        stroke: normalizeColor(frame.stroke),
        fillOpacity: a['fill-opacity'] ?? a.opacity ?? null,
        strokeOpacity: a['stroke-opacity'] ?? null,
        strokeWidth: a['stroke-width'] ?? null,
        rx: tag === 'rect' && a.rx ? Number(a.rx) : null,
        filtered: frame.filtered,
        commands: tag === 'path' && a.d ? (a.d.match(/[a-zA-Z]/g) || []).length : tag === 'polygon' || tag === 'polyline' ? (a.points || '').trim().split(/[\s,]+/).length / 2 : null,
        order: out.length,
      });
    }
    if (!selfClosing) stack.push(frame);
  }
  return out;
}

/** WCAG relative luminance of `#RRGGBB`. */
export function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two `#RRGGBB` colours, to two decimals. */
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

/** `top` at `opacity` painted over `under` (both `#RRGGBB`). */
export function composite(top, opacity, under) {
  const o = Math.max(0, Math.min(1, Number(opacity ?? 1)));
  if (o >= 1 || !under) return top;
  const ch = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map((i) => Math.round(ch(top, i) * o + ch(under, i) * (1 - o)).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Tallest box a shape may have to count as text (an outlined glyph run or a small icon). */
export const TEXT_MAX_HEIGHT = 64;
/** Fewest path commands (or polygon points) a text shape has; a plain or rounded rectangle, a divider or a dot has fewer. */
export const TEXT_MIN_COMMANDS = 12;

const solid = (s) => s.fill && s.fill !== 'gradient' && s.box && !s.filtered;
const contains = (outer, inner) => outer.x <= inner.x + 0.5 && outer.y <= inner.y + 0.5
  && outer.x + outer.w >= inner.x + inner.w - 0.5 && outer.y + outer.h >= inner.y + inner.h - 0.5;

/**
 * Each text colour on each background it sits on, with their contrast ratio. Text is a
 * solid-filled path, polygon or polyline at most TEXT_MAX_HEIGHT tall with at least
 * TEXT_MIN_COMMANDS commands (designs export text as outlined glyphs, so small icons
 * count too; rectangles, dividers and dots don't). Its background is every larger
 * solid shape drawn before it whose box holds it, composited in paint order with their
 * opacities; blurred shapes (a `filter`, such as a glow) are left out. `textShapes` limits
 * the text looked at (a crop); backgrounds come from the whole design.
 */
export function contrastPairs(all, textShapes = all) {
  const pairs = new Map();
  for (const t of textShapes) {
    if (!['path', 'polygon', 'polyline'].includes(t.tag) || !solid(t) || t.box.h > TEXT_MAX_HEIGHT || t.box.h < 3 || t.box.w < 3 || (t.commands ?? 0) < TEXT_MIN_COMMANDS) continue;
    const area = t.box.w * t.box.h;
    const under = all.filter((b) => b.order < t.order && b !== t && solid(b) && b.box.w * b.box.h > area && contains(b.box, t.box));
    if (!under.length) continue;
    let background = null;
    for (const b of under) background = composite(b.fill, b.fillOpacity, background);
    const text = composite(t.fill, t.fillOpacity, background);
    const key = `${text} on ${background}`;
    const p = pairs.get(key) || { text, background, ratio: contrastRatio(text, background), uses: 0, example: t.box, on: under[under.length - 1].box };
    p.uses++;
    pairs.set(key, p);
  }
  return [...pairs.values()].sort((p, q) => p.ratio - q.ratio || q.uses - p.uses);
}

/** Colours, radii and rectangles of an SVG, optionally only those touching a crop. */
export function extractTokens(svg, { crop = null, rects = 40 } = {}) {
  const view = /viewBox\s*=\s*"([^"]+)"/.exec(svg)?.[1]?.split(/[\s,]+/).map(Number) || null;
  const every = shapes(svg);
  const all = every.filter((s) => !crop || intersects(s.box, crop));
  const colors = new Map();
  const note = (value, role, s, opacity) => {
    if (!value) return;
    const key = opacity && Number(opacity) !== 1 ? `${value} @ ${opacity}` : value;
    const c = colors.get(key) || { value, opacity: opacity && Number(opacity) !== 1 ? opacity : null, fill: 0, stroke: 0, largest: null };
    c[role]++;
    if (s.box && (!c.largest || s.box.w * s.box.h > c.largest.w * c.largest.h)) c.largest = { tag: s.tag, ...s.box };
    colors.set(key, c);
  };
  for (const s of all) { note(s.fill, 'fill', s, s.fillOpacity); note(s.stroke, 'stroke', s, s.strokeOpacity); }
  const radii = new Map();
  for (const s of all.filter((x) => x.rx !== null)) {
    const r = radii.get(s.rx) || { rx: s.rx, count: 0, strokeWidth: s.strokeWidth, example: s.box };
    r.count++;
    radii.set(s.rx, r);
  }
  const rectList = all
    .filter((s) => s.tag === 'rect' && s.box)
    .sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)
    .slice(0, rects)
    .map((s) => ({ ...s.box, rx: s.rx, fill: s.fill, stroke: s.stroke, strokeWidth: s.strokeWidth }));
  return {
    viewBox: view,
    crop,
    shapes: all.length,
    colors: [...colors.values()].sort((p, q) => q.fill + q.stroke - (p.fill + p.stroke)),
    radii: [...radii.values()].sort((p, q) => q.count - p.count),
    rects: rectList,
    contrast: contrastPairs(every, all),
  };
}

/** The tables as markdown, for /spec to pick token rows from. */
export function tokensMarkdown(file, t) {
  const box = (b) => (b ? `${b.x}, ${b.y}, ${b.w}, ${b.h}` : '(transformed)');
  const out = [`## ${file}${t.crop ? ` · crop ${box(t.crop)}` : ''}`, '', `${t.shapes} shapes. viewBox: ${t.viewBox ? t.viewBox.join(' ') : 'none'}.`, ''];
  out.push('### Colours', '', '| Colour | Opacity | Fill uses | Stroke uses | Largest use (x, y, w, h) |', '|---|---|---|---|---|');
  for (const c of t.colors) out.push(`| \`${c.value}\` | ${c.opacity ?? ''} | ${c.fill} | ${c.stroke} | ${c.largest ? `${c.largest.tag} ${box(c.largest)}` : ''} |`);
  out.push('', '### Radii (`rx` on rects)', '', '| rx | Uses | Stroke width | Example (x, y, w, h) |', '|---|---|---|---|');
  for (const r of t.radii) out.push(`| ${r.rx} | ${r.count} | ${r.strokeWidth ?? ''} | ${box(r.example)} |`);
  out.push('', `### Rectangles (largest ${t.rects.length})`, '', '| x, y, w, h | rx | Fill | Stroke |', '|---|---|---|---|');
  for (const r of t.rects) out.push(`| ${box(r)} | ${r.rx ?? ''} | ${r.fill ?? ''} | ${r.stroke ? `${r.stroke}${r.strokeWidth ? ` ${r.strokeWidth}px` : ''}` : ''} |`);
  out.push('', 'A stroke is centred on the shape edge: a 1 px stroke on `rx="23.5"` draws an outer radius of 24 px.', '');
  out.push(`### Text on background (WCAG contrast, lowest first)`, '', '| Text | Background | Ratio | Uses | Example text (x, y, w, h) | Sits on (x, y, w, h) |', '|---|---|---|---|---|---|');
  for (const p of t.contrast) out.push(`| \`${p.text}\` | \`${p.background}\` | ${p.ratio.toFixed(2)}:1 | ${p.uses} | ${box(p.example)} | ${box(p.on)} |`);
  out.push('', `Text is any solid-filled path up to ${TEXT_MAX_HEIGHT} px tall with ${TEXT_MIN_COMMANDS} or more commands (outlined glyphs, and small icons too); its background is the solid shapes under it, composited with their opacities. WCAG AA needs 4.5:1 for body text and 3:1 for large text (24 px, or 18.66 px bold) and for icons. Check each pair against the Spec's accessibility ACs before the Spec Gate (R-SPEC-18).`, '');
  return out.join('\n');
}

export function parseCrop(text) {
  const n = String(text).split(',').map((v) => Number(v.trim()));
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) throw new Error(`a crop is four numbers "x,y,w,h", not "${text}"`);
  return { x: n[0], y: n[1], w: n[2], h: n[3] };
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { crop: { type: 'string' }, region: { type: 'string' }, json: { type: 'boolean', default: false }, rects: { type: 'string', default: '40' }, root: { type: 'string', default: process.cwd() } },
  });
  let file = positionals[0];
  let crop = values.crop ? parseCrop(values.crop) : null;
  if (values.region) {
    const { designRegions } = await import('./render-tiles.mjs');
    const spec = join(values.root, 'specs', 'spec.md');
    if (!existsSync(spec)) throw new Error('--region needs specs/spec.md');
    const r = designRegions(readFileSync(spec, 'utf8')).find((x) => x.id === values.region);
    if (!r) throw new Error(`${values.region} is not in the Spec's Design references table`);
    if (!r.crop) throw new Error(`${values.region} has no numeric crop yet`);
    crop = r.crop;
    file ||= r.file;
  }
  if (!file) throw new Error('usage: extract-tokens.mjs <file.svg> [--crop x,y,w,h] | --region D-…');
  const path = existsSync(file) ? resolve(file) : join(values.root, 'specs', file);
  if (!/\.svg$/i.test(path)) throw new Error(`${file} is not an SVG: tokens come from SVG source only`);
  const t = extractTokens(readFileSync(path, 'utf8'), { crop, rects: Number(values.rects) });
  process.stdout.write(values.json ? JSON.stringify(t, null, 2) + '\n' : tokensMarkdown(file, t));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((e) => { process.stderr.write(`extract-tokens: ${e.message}\n`); process.exit(1); });
}
