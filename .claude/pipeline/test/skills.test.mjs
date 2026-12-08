// Self-tests for the skills in .claude/skills/ (template-spec §5.11 SKILL) and the
// visual-check scripts' pure parts.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

import { splitFrontMatter, parseFrontMatterText } from '../lib/frontmatter.mjs';
import { parseSpec, specExitProblems } from '../lib/spec.mjs';
import { parsePlan, REQUIRED_KEYS, deriveWaves, wavesMatch } from '../lib/plan.mjs';
import { computeState } from '../lib/state.mjs';
import { tilePlan, tileNames, pageBase, designRegions, isStale, svgSize, findChrome, renderTiles, MAX_TILE } from '../../skills/visual-check/scripts/render-tiles.mjs';
import { extractTokens, pathBox, normalizeColor, translationOf, contrastRatio, composite, tokensMarkdown } from '../../skills/visual-check/scripts/extract-tokens.mjs';
import { parseShot } from '../../skills/visual-check/scripts/screenshot.mjs';
import { NOW, BRIEF, makeSpec, minutesAgo } from './helpers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLAUDE = join(HERE, '..', '..');
const SKILLS = join(CLAUDE, 'skills');
const STAGES = ['next', 'spec', 'plan', 'build'];
const HELPERS = ['visual-check', 'pipeline-tdd', 'pipeline-codebase-design', 'angular-developer', 'angular-new-app'];
const COPIED = ['pipeline-tdd', 'pipeline-codebase-design', 'angular-developer', 'angular-new-app'];
const read = (...p) => readFileSync(join(...p), 'utf8');

function skill(name) {
  const text = read(SKILLS, name, 'SKILL.md');
  const { raw, body } = splitFrontMatter(text);
  return { text, raw, body, data: parseFrontMatterText(raw) };
}

function filesUnder(dir) {
  const out = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name !== '.DS_Store') out.push(f); } };
  walk(dir);
  return out;
}

// ---------- the skill set ----------

test('R-SKILL-02: .claude/skills holds exactly the nine skills', () => {
  const dirs = readdirSync(SKILLS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  assert.deepEqual(dirs, [...STAGES, ...HELPERS].sort());
});

const COMMUNITY = ['pipeline-tdd', 'pipeline-codebase-design'];

test('R-SKILL-02: each community copy carries the pipeline- prefix, so a personal install of its source skill cannot shadow it', () => {
  for (const name of COMMUNITY) {
    const { data } = skill(name);
    assert.equal(data.name, name, `${name}: front matter name`);
    const source = (data.metadata?.source || '').split(' @ ')[0].split('/').at(-1);
    assert.equal(`pipeline-${source}`, name, `${name}: the source skill's name with the prefix`);
  }
});

test('R-SKILL-02, R-SKILL-03: every skill an agent preloads is one of the template\'s, and no agent or skill text names a community skill by its source name', () => {
  const ours = new Set([...STAGES, ...HELPERS]);
  const AGENTS = join(CLAUDE, 'agents');
  for (const f of readdirSync(AGENTS).filter((n) => n.endsWith('.md'))) {
    const { raw } = splitFrontMatter(read(AGENTS, f));
    const list = (raw.match(/^skills:\n((?: {2}- [\w-]+\n)+)/m) || [])[1] || '';
    const preloads = [...list.matchAll(/- ([\w-]+)/g)].map((m) => m[1]);
    assert.ok(preloads.length > 0, `${f}: a skills list`);
    for (const s of preloads) assert.ok(ours.has(s), `${f}: preloads ${s}, which isn't in .claude/skills/`);
  }
  const bare = /(?<![\w-])(tdd|codebase-design)(?![\w-])/;
  const texts = [
    ...readdirSync(AGENTS).filter((n) => n.endsWith('.md')).map((n) => [`agents/${n}`, read(AGENTS, n)]),
    ...filesUnder(SKILLS).filter((p) => p.endsWith('.md')).map((p) => [relative(CLAUDE, p), read(p)]),
  ];
  for (const [path, text] of texts) {
    const body = text.startsWith('---\n') ? splitFrontMatter(text).body : text; // metadata.source/edited name the source on purpose
    const m = body.match(bare);
    assert.equal(m, null, `${path}: names "${m?.[1]}"; the template's copy is pipeline-${m?.[1]}`);
  }
});

test('R-SKILL-06: the last line of every SKILL.md, copied skills included, is pipeline-skill: <name>', () => {
  for (const name of [...STAGES, ...HELPERS]) {
    const { text, data } = skill(name);
    assert.equal(data.name, name, `${name}: front matter name`);
    assert.ok(text.endsWith('\n'), `${name}: ends with a newline`);
    const lines = text.slice(0, -1).split('\n');
    assert.equal(lines.at(-1), `pipeline-skill: ${name}`, `${name}: last line`);
    assert.equal(text.match(/^pipeline-skill: /gm).length, 1, `${name}: one marker line`);
  }
});

test('R-SKILL-10: the four Stage skills set no model and no effort', () => {
  for (const name of STAGES) {
    const { data, raw } = skill(name);
    assert.equal('model' in data, false, `${name} sets model`);
    assert.equal('effort' in data, false, `${name} sets effort`);
    assert.doesNotMatch(raw, /^\s*(model|effort)\s*:/m, `${name}: no model or effort key at any level`);
  }
});

test('R-SKILL-05: Stage skills are model-invocable and say "Use only when the user runs"; every helper has user-invocable: false', () => {
  for (const name of STAGES) {
    const { data } = skill(name);
    assert.equal('disable-model-invocation' in data, false, name);
    assert.equal('user-invocable' in data, false, name);
    const want = name === 'next' ? 'Use only when the user runs /next.' : `Use only when the user runs /${name} or /next.`;
    assert.ok(data.description.endsWith(want), `${name} description: ${data.description}`);
  }
  for (const name of HELPERS) assert.equal(skill(name).data['user-invocable'], 'false', name);
});

test('R-SKILL-01: each copied skill records its source URL, commit and license, ships its LICENSE, and only pipeline-tdd is marked edited', () => {
  for (const name of COPIED) {
    const { data } = skill(name);
    assert.match(data.metadata?.source || '', /^https:\/\/github\.com\/\S+ @ [0-9a-f]{40}\b.*\((MIT)\)$/, `${name}: metadata.source`);
    assert.match(read(SKILLS, name, 'LICENSE'), /^(The )?MIT License/, `${name}: LICENSE`);
    assert.equal(Boolean(data.metadata?.edited), name === 'pipeline-tdd', `${name}: metadata.edited`);
  }
  for (const name of [...STAGES, 'visual-check']) assert.equal(skill(name).data.metadata?.source, undefined, `${name} is new, not copied`);
});

test('R-SKILL-03: the edited pipeline-tdd takes seams from the Plan, never asks a person, cites ACs, keeps red type-checking and lint-clean (_ parameters, B-71) and adds the trailer', () => {
  const { body } = skill('pipeline-tdd');
  assert.match(body, /\*\*Seams\*\* key/);
  assert.match(body, /PR body's Acceptance Criteria/);
  assert.doesNotMatch(body, /confirm them with the user|Ask: "/);
  assert.match(body, /Domain terms/);
  assert.match(body, /AC IDs it covers/);
  assert.match(body, /throws `new Error\('not implemented'\)`/);
  assert.match(body, /Prefix every parameter the stub doesn't use with `_`/);
  assert.match(body, /Pipeline-Agent: <agent> T-NN/);
  assert.match(body, /judged at the reviewer step/);
  assert.doesNotMatch(body, /`code-review` skill/);
});

test('R-HOOK-07: /plan and /build declare guard-stage as a PreToolUse hook in their front matter; no other skill declares hooks', () => {
  for (const name of [...STAGES, ...HELPERS]) {
    const { raw } = skill(name);
    if (name === 'plan' || name === 'build') {
      assert.match(raw, /^hooks:\n  PreToolUse:\n    - hooks:\n        - type: command\n          command: node "\$CLAUDE_PROJECT_DIR\/\.claude\/hooks\/guard-stage\.mjs" (plan|build)$/m, name);
      assert.ok(raw.includes(`guard-stage.mjs" ${name}`), `${name} passes its own Stage`);
    } else {
      assert.doesNotMatch(raw, /^hooks:/m, name);
    }
  }
});

test('R-SKILL-09: the Stage skills carry their supporting files, and every file a skill links to exists', () => {
  for (const f of ['spec/spec-skeleton.md', 'spec/format.md', 'plan/plan-skeleton.md', 'plan/format.md', 'plan/t01-standard.md', 'build/halts.md']) {
    assert.ok(existsSync(join(SKILLS, f)), f);
  }
  for (const file of filesUnder(SKILLS).filter((f) => f.endsWith('.md'))) {
    for (const m of read(file).matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)) {
      if (/^https?:/.test(m[1])) continue;
      assert.ok(existsSync(join(dirname(file), m[1])), `${relative(SKILLS, file)} links to missing ${m[1]}`);
    }
  }
});

test('stack markers in .claude/skills/: the [ng] skill files carry theirs, and no other skill file mentions the stack', () => {
  for (const name of ['angular-developer', 'angular-new-app']) assert.equal(skill(name).data.metadata?.stack, 'angular', name);
  assert.match(read(SKILLS, 'plan', 't01-standard.md').split('\n')[0], /^<!-- stack: angular\b/);
  assert.equal(read(SKILLS, 'visual-check', 'scripts', 'screenshot.mjs').split('\n')[0], '// stack: angular');
  const marked = new Set([join(SKILLS, 'plan', 't01-standard.md'), join(SKILLS, 'visual-check', 'scripts', 'screenshot.mjs')]);
  for (const file of filesUnder(SKILLS)) {
    const rel = relative(SKILLS, file);
    if (rel.startsWith('angular-developer/') || rel.startsWith('angular-new-app/') || marked.has(file)) continue;
    assert.doesNotMatch(read(file), /angular/i, `${rel} mentions the stack without a marker`);
  }
});

// ---------- the documents the Stage skills write ----------

const sections = (text) => [...splitFrontMatter(text).body.matchAll(/^## (.+)$/gm)].map((m) => m[1]);

test('spec-skeleton.md has the §6.1 front matter and sections, in order, and parses', () => {
  const text = read(SKILLS, 'spec', 'spec-skeleton.md');
  const { data } = splitFrontMatter(text).raw ? { data: parseFrontMatterText(splitFrontMatter(text).raw) } : { data: {} };
  assert.deepEqual(Object.keys(data), ['spec', 'version', 'status', 'brief', 'approval', 'open_questions']);
  assert.deepEqual(Object.keys(data.approval), ['approved_by', 'approved_at', 'approved_version']);
  assert.equal(data.version, '0.1');
  assert.equal(data.status, 'draft');
  assert.deepEqual(sections(text), ['1. Summary', '2. Scope', '3. Design references', '4. Domain terms', '5. Requirements and acceptance criteria', '6. Data contract', '7. Open questions', '8. Decisions', '9. Brief coverage', '10. Changelog']);
  const spec = parseSpec(text);
  assert.equal(spec.questions.length, 0);
  assert.equal(designRegions(text).length, 0, 'the placeholder row is not a region until /spec fills it in');
});

test('plan-skeleton.md has the §6.2 front matter and sections, in order, and its Tickets parse with their waves', () => {
  const text = read(SKILLS, 'plan', 'plan-skeleton.md');
  const data = parseFrontMatterText(splitFrontMatter(text).raw);
  assert.deepEqual(Object.keys(data), ['plan', 'version', 'status', 'spec_version', 'approval', 'spec_gaps']);
  assert.equal(data.version, '1');
  assert.deepEqual(sections(text), ['1. Summary', '2. Architecture decisions', '3. Build order', '4. Tickets', '5. Spec gaps', '6. Changelog']);
  const plan = parsePlan(text);
  assert.deepEqual(plan.tickets.map((t) => t.id), ['T-01', 'T-02']);
  for (const t of plan.tickets) for (const k of REQUIRED_KEYS) assert.ok(k in t.keys, `${t.id} ${k}`);
  assert.ok(wavesMatch(plan.waves, deriveWaves(plan.tickets)));
});

test('R-KIT-02: every command SCAFFOLD.md runs is on the settings allow list or a file command inside the worktree, and ng new runs in the gitignored .scaffold-tmp/', () => {
  const scaffold = read(CLAUDE, 'stack', 'angular', 'scaffold', 'SCAFFOLD.md');
  const allow = JSON.parse(read(CLAUDE, 'settings.json')).permissions.allow
    .map((e) => /^Bash\((.*?)(?: \*|\*)?\)$/.exec(e)?.[1]).filter(Boolean);
  const FILE_COMMANDS = ['cd', 'mkdir', 'cp', 'mv', 'rm'];  // acceptEdits allows these inside the project
  const blocks = [...scaffold.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1].replace(/\\\n\s*/g, ' '));
  assert.ok(blocks.length >= 4);
  const commands = blocks.flatMap((b) => b.split('\n')).flatMap((l) => l.split(/&&|\|\||;/)).map((c) => c.trim()).filter(Boolean);
  for (const c of commands) {
    const ok = FILE_COMMANDS.includes(c.split(/\s+/)[0]) || allow.some((p) => c === p || c.startsWith(`${p} `));
    assert.ok(ok, `SCAFFOLD.md runs "${c}", which would prompt in the /build tab`);
  }
  assert.ok(!/mktemp|\$tmp\b|node -p/.test(scaffold), 'no temporary folder outside the project, no bare node');
  assert.match(scaffold, /mkdir -p \.scaffold-tmp\ncd \.scaffold-tmp && npx -y @angular\/cli@22 new /);
  assert.ok(read(CLAUDE, '..', '.gitignore').split('\n').includes('.scaffold-tmp/'));
});

test('R-PLAN-06: t01-standard.md starts "copy the scaffold kit, following SCAFFOLD.md", cites every SCAFFOLD.md step, and parses as T-01\'s Standard scaffold', () => {
  const standard = read(SKILLS, 'plan', 't01-standard.md').split('\n').slice(1).join('\n').trimEnd();
  assert.match(standard, /^- \*\*Standard scaffold:\*\* copy the scaffold kit, following SCAFFOLD\.md\b/);
  const scaffold = read(CLAUDE, 'stack', 'angular', 'scaffold', 'SCAFFOLD.md');
  const steps = [...scaffold.matchAll(/^## (\d+)\. /gm)].map((m) => Number(m[1]));
  assert.deepEqual(steps, [1, 2, 3, 4, 5, 6, 7]);
  for (const n of steps) assert.match(standard, new RegExp(`^  - Step ${n}: `, 'm'), `step ${n} is cited`);
  for (const key of ['json-server', '0.17.4', '--ai-config=none', 'noUncheckedIndexedAccess', 'npx husky init', 'npx playwright install chromium', 'tokens.css']) {
    assert.ok(scaffold.includes(key) && standard.includes(key), `${key} in both`);
  }
  const plan = parsePlan(read(SKILLS, 'plan', 'plan-skeleton.md').replace(/^- \*\*Standard scaffold:\*\*.*$/m, standard));
  const t01 = plan.tickets.find((t) => t.id === 'T-01');
  assert.match(t01.keys['Standard scaffold'], /^copy the scaffold kit, following SCAFFOLD\.md/);
  assert.equal(t01.keys['Standard scaffold'].split('\n').length, 8);
  assert.ok('This project adds' in t01.keys);
  for (const k of REQUIRED_KEYS) assert.ok(k in t01.keys, k);
});

test('R-SPEC-11: a Spec with an open question never reaches the Spec Gate, even marked in-review', () => {
  const open = '### Q-01: Font family · `open`\n\n**Answer:**\n';
  const state = (questions) => computeState({ briefFiles: BRIEF, now: NOW, maxTickets: 3, templateVersion: '1.0.0', planTime: minutesAgo(5), worktrees: [], specText: makeSpec({ status: 'in-review', approved: '', questions }) });
  const s = state(open);
  assert.deepEqual([s.stage, s.state], ['spec', 'due']);
  assert.ok(specExitProblems(parseSpec(makeSpec({ status: 'in-review', questions: open }))).includes('1 open questions'));
  const settled = state('### Q-01: Font family · `resolved` → DEC-01\n\n**Answer:** Inter\n');
  assert.deepEqual([settled.stage, settled.state, settled.gate], ['spec', 'gate', 'spec']);
});

test('R-STACK-04: stack.json holds the test globs, the format command, the default ports and the Node range', () => {
  const s = JSON.parse(read(CLAUDE, 'stack', 'angular', 'stack.json'));
  assert.deepEqual(s.testGlobs, ['src/**/*.spec.ts', 'e2e/**/*.spec.ts']);
  assert.equal(s.format[0], 'node_modules/.bin/prettier');
  assert.deepEqual(s.ports, { app: 4200, api: 3001 });
  assert.equal(s.node, '^22.22.3 || ^24.15.0');
});

test('R-STATE-06: pipeline-status --brief prints the Brief paths and sha256 values the check compares, with no GitHub call', () => {
  const dir = mkdtempSync(join(tmpdir(), 'brief-'));
  try {
    mkdirSync(join(dir, 'specs', '.render'), { recursive: true });
    writeFileSync(join(dir, 'specs', 'A design.svg'), '<svg/>');
    writeFileSync(join(dir, 'specs', 'spec.md'), 'not a Brief file');
    writeFileSync(join(dir, 'specs', '.DS_Store'), 'x');
    writeFileSync(join(dir, 'specs', '.render', 'tile.png'), 'x');
    const r = spawnSync(process.execPath, [join(CLAUDE, 'pipeline', 'pipeline-status.mjs'), '--brief', '--root', dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout), { brief: [{ path: 'specs/A design.svg', sha256: createHash('sha256').update('<svg/>').digest('hex') }] });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------- visual-check scripts ----------

test('visual-check: tiles are at most 1,930 px tall, split evenly and without gaps', () => {
  assert.deepEqual(tilePlan({ x: 0, y: 0, w: 1920, h: 1384 }), [{ x: 0, y: 0, w: 1920, h: 1384 }]);
  assert.deepEqual(tilePlan({ x: 0, y: 0, w: 1920, h: 3855 }).map((t) => [t.y, t.h]), [[0, 1928], [1928, 1927]]);
  const parts = tilePlan({ x: 142, y: 1300, w: 1646, h: 4001 });
  assert.equal(parts.length, 3);
  assert.ok(parts.every((p) => p.h <= MAX_TILE && p.x === 142 && p.w === 1646));
  assert.equal(parts.reduce((y, p) => { assert.equal(p.y, y); return y + p.h; }, 1300), 5301);
  assert.deepEqual(tileNames('D-ACCT.details', 2), ['D-ACCT.details-1.png', 'D-ACCT.details-2.png']);
  assert.deepEqual(tileNames('D-DASH.nav', 1), ['D-DASH.nav.png']);
  assert.equal(pageBase('specs/🧪 Test Assignment Frontend.pdf'), 'test-assignment-frontend');
  assert.equal(pageBase('ACCOUNT GENERAL.svg'), 'account-general');
});

test('visual-check: Design Regions and crops come from the Spec, and a crop that is not four numbers gets none', () => {
  const regions = designRegions(read(HERE, 'fixtures', 'spec.example.md'));
  const byId = new Map(regions.map((r) => [r.id, r]));
  assert.deepEqual(byId.get('D-DASH.header'), { id: 'D-DASH.header', file: 'DASHBOARD.svg', crop: { x: 0, y: 0, w: 1920, h: 96 }, cropText: '0, 0, 1920, 96' });
  assert.equal(byId.get('D-ACCT.details').crop, null);
  assert.equal(byId.get('D-ACCT.communication').crop, null);
  assert.equal(regions.length, 14);
});

test('visual-check: a tile is rendered when missing, older than its design, or its crop changed', () => {
  const crop = { x: 0, y: 0, w: 10, h: 10 };
  const fresh = { tileExists: true, tileMtime: 2, sourceMtime: 1, recordedCrop: crop, crop };
  assert.equal(isStale(fresh), false);
  assert.equal(isStale({ ...fresh, tileExists: false }), true);
  assert.equal(isStale({ ...fresh, sourceMtime: 3 }), true);
  assert.equal(isStale({ ...fresh, recordedCrop: { ...crop, h: 11 } }), true);
  assert.equal(isStale({ ...fresh, force: true }), true);
  assert.deepEqual(svgSize('<svg width="1920" height="3855" viewBox="0 0 1920 3855">'), { w: 1920, h: 3855 });
  assert.deepEqual(svgSize('<svg width="300" height="200">'), { w: 300, h: 200 });
});

const SVG = `<svg width="200" height="100" viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="g"><stop stop-color="#FF0000"/></linearGradient><clipPath id="c"><rect width="9" height="9" fill="#00FF00"/></clipPath></defs>
<rect width="200" height="100" fill="#121622"/>
<g transform="translate(10 20)"><rect x="5" y="5" width="50" height="30" rx="23.5" fill="#1E2233" stroke="#313B54"/></g>
<path d="M150 10H190V40H150Z" fill="#e5e7eb"/>
<g transform="rotate(45)"><rect width="10" height="10" fill="#abc"/></g>
<circle cx="100" cy="80" r="5" fill="url(#g)"/>
<rect x="60" y="60" width="4" height="4" style="fill: rgb(59, 130, 246); fill-opacity: 0.3"/>
</svg>`;

test('visual-check: extract-tokens reads colours, radii and positioned rects, through translations and within a crop', () => {
  const t = extractTokens(SVG);
  const colors = new Map(t.colors.map((c) => [c.opacity ? `${c.value} @ ${c.opacity}` : c.value, c]));
  assert.deepEqual([...colors.keys()].sort(), ['#121622', '#1E2233', '#313B54', '#3B82F6 @ 0.3', '#AABBCC', '#E5E7EB', 'gradient'].sort());
  assert.equal(colors.get('#313B54').stroke, 1);
  assert.equal(colors.has('#00FF00'), false, 'shapes inside <defs> are skipped');
  assert.deepEqual(t.radii.map((r) => [r.rx, r.count]), [[23.5, 1]]);
  const card = t.rects.find((r) => r.fill === '#1E2233');
  assert.deepEqual([card.x, card.y, card.w, card.h], [15, 25, 50, 30]);
  assert.equal(t.rects.some((r) => r.fill === '#AABBCC'), false, 'a rotated rect gets no position');
  const cropped = extractTokens(SVG, { crop: { x: 0, y: 0, w: 100, h: 100 } });
  assert.equal(cropped.colors.some((c) => c.value === '#E5E7EB'), false, 'the path at x 150 is outside the crop');
  assert.deepEqual(t.viewBox, [0, 0, 200, 100]);
});

// A glyph-like path: 12 or more commands, as outlined text exports.
const GLYPHS = (x, y, fill, extra = '') => `<path d="M${x} ${y}h2v8h-2zM${x + 3} ${y}h2v8h-2zM${x + 6} ${y}h2v8h-2zM${x + 9} ${y}h2v8h-2z" fill="${fill}"${extra}/>`;
const CONTRAST_SVG = `<svg width="400" height="200" viewBox="0 0 400 200" xmlns="http://www.w3.org/2000/svg">
<rect width="400" height="200" fill="#121622"/>
<g filter="url(#blur)"><ellipse cx="200" cy="100" rx="300" ry="100" fill="#FFFFFF"/></g>
<rect x="10" y="10" width="200" height="100" rx="8" fill="#1E2233"/>
<rect x="20" y="20" width="80" height="30" rx="4" fill="#3B82F6"/>
${GLYPHS(30, 30, '#FFFFFF')}
${GLYPHS(30, 70, '#3B82F6')}
${GLYPHS(30, 90, '#8A8B98')}
<rect x="250" y="20" width="100" height="40" fill="#FFFFFF" fill-opacity="0.5"/>
${GLYPHS(260, 30, '#000000')}
<path d="M120 70H200V72H120Z" fill="#E5E7EB"/>
<path d="M300 150h60v40h-60z" fill="#E5E7EB"/>
</svg>`;

test('R-SKILL-04, R-SPEC-18: extract-tokens lists each text colour on the shapes under it, with the WCAG contrast ratio, lowest first (B-72)', () => {
  assert.equal(contrastRatio('#FFFFFF', '#000000'), 21);
  assert.equal(contrastRatio('#FFFFFF', '#3B82F6'), 3.68);
  assert.equal(contrastRatio('#3B82F6', '#1E2233'), 4.29);
  assert.equal(composite('#FFFFFF', 0.5, '#121622'), '#898B91');
  const t = extractTokens(CONTRAST_SVG);
  const pairs = t.contrast.map((p) => [p.text, p.background, p.ratio, p.uses]);
  assert.deepEqual(pairs, [
    ['#FFFFFF', '#3B82F6', 3.68, 1],
    ['#3B82F6', '#1E2233', 4.29, 1],
    ['#8A8B98', '#1E2233', 4.68, 1],
    ['#000000', '#898B91', 6.17, 1],
  ], 'the smallest shape under the text decides; a blurred glow is no background; a half-opaque one is composited; a divider and a plain rectangle are not text');
  const md = tokensMarkdown('d.svg', t);
  assert.match(md, /### Text on background \(WCAG contrast, lowest first\)/);
  assert.match(md, /\| `#FFFFFF` \| `#3B82F6` \| 3\.68:1 \| 1 \|/);
  const cropped = extractTokens(CONTRAST_SVG, { crop: { x: 240, y: 10, w: 120, h: 60 } });
  assert.deepEqual(cropped.contrast.map((p) => p.text), ['#000000'], 'a crop limits the text; backgrounds still come from the whole design');
});

test('visual-check: path boxes, colours and transforms parse the forms design tools export', () => {
  assert.deepEqual(pathBox('M150 10H190V40H150Z'), { x: 150, y: 10, w: 40, h: 30 });
  assert.deepEqual(pathBox('m10 10 l5 5 h10'), { x: 10, y: 10, w: 15, h: 5 });
  assert.deepEqual(pathBox('M0 0C10 20 30 40 50 60'), { x: 0, y: 0, w: 50, h: 60 });
  assert.equal(normalizeColor('#abc'), '#AABBCC');
  assert.equal(normalizeColor('#3b82f6ff'), '#3B82F6');
  assert.equal(normalizeColor('none'), null);
  assert.equal(normalizeColor('url(#paint0)'), 'gradient');
  assert.deepEqual(translationOf('translate(10 20) matrix(1 0 0 1 5 5)'), { x: 15, y: 25 });
  assert.equal(translationOf('rotate(90 10 10)'), null);
});

test('visual-check: screenshot --shot takes a route and its regions', () => {
  assert.deepEqual(parseShot('/dashboard=D-DASH.header, D-DASH.nav'), { route: '/dashboard', regions: ['D-DASH.header', 'D-DASH.nav'] });
  assert.throws(() => parseShot('dashboard=D-DASH.header'));
  assert.throws(() => parseShot('/dashboard='));
});

test('visual-check: render-tiles renders a page and a region through system Chrome, then skips them while fresh', { skip: findChrome() ? false : 'Google Chrome not installed' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'tiles-'));
  try {
    mkdirSync(join(root, 'specs'));
    writeFileSync(join(root, 'specs', 'Page.svg'), '<svg width="300" height="2000" viewBox="0 0 300 2000" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="2000" fill="#123456"/></svg>');
    writeFileSync(join(root, 'specs', 'spec.md'), '## 3. Design references\n\n| Region | File | Crop (x, y, w, h) | Tile | Notes |\n|---|---|---|---|---|\n| `D-P.box` | Page.svg | 10, 20, 30, 40 | | |\n');
    const first = await renderTiles(root, { pages: true, regions: true });
    assert.deepEqual(first.tiles.map((t) => [t.path, t.rendered]), [['specs/.render/pages/page-1.png', true], ['specs/.render/pages/page-2.png', true], ['specs/.render/D-P.box.png', true]]);
    const png = readFileSync(join(root, 'specs', '.render', 'D-P.box.png'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [30, 40], 'the region tile is the crop, at 1 px per design unit');
    const page1 = readFileSync(join(root, 'specs', '.render', 'pages', 'page-1.png'));
    assert.deepEqual([page1.readUInt32BE(16), page1.readUInt32BE(20)], [300, 1000]);
    const again = await renderTiles(root, { pages: true, regions: true });
    assert.ok(again.tiles.every((t) => !t.rendered));
    assert.ok(statSync(join(root, 'specs', '.render', 'manifest.json')).isFile());
  } finally { rmSync(root, { recursive: true, force: true }); }
});
