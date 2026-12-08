// Self-tests for stack marking (template-spec §5.17 STACK, §7's [ng] list).
//
// Scope: the files the template owns and a project never edits: everything under `.claude/`
// (minus worktrees and local settings) and the fixed root files. The project's own files
// (its app, README.md, .gitignore after T-01 merges `ng new`'s) are the project's business.
//
// Agreed exemptions from R-STACK-03 (build log B-01, B-26, B-35, B-45):
//   - files inside a marked skill folder (the folder is marked through its SKILL.md);
//   - `.claude/pipeline/test/`: fixtures are data, and these tests must name the stack;
//   - an agent's `skills:` entry naming a marked skill;
//   - CLAUDE.md's import line of the stack house rules;
//   - in `.claude/settings.json`: the name of the MCP server that the marked `.mcp.json` defines,
//     its tools (`mcp__<server>__<tool>`), and an allow entry for the command it runs
//     (`Bash(npx -y @<stack>/cli@22 *)`, which T-01 uses for `ng new`: v0.2, B-38, B-46).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync, mkdtempSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseFrontMatter } from '../lib/frontmatter.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** §7's [ng] entries outside the stack folder: the complete list (R-STACK-02). A trailing `/` is a skill folder. */
const NG = [
  '.mcp.json',
  '.claude/agents/scaffolder.md',
  '.claude/hooks/format.mjs',
  '.claude/skills/plan/t01-standard.md',
  '.claude/skills/visual-check/scripts/screenshot.mjs',
  '.claude/skills/angular-developer/',
  '.claude/skills/angular-new-app/',
];
const ROOT_FILES = ['CLAUDE.md', 'PIPELINE.md', 'README.md', '.mcp.json', 'init', '.github/pull_request_template.md', '.prettierignore', '.vscode/settings.json'];

const posix = (p) => p.split(sep).join('/');

function stackName(root) {
  const dir = join(root, '.claude', 'stack');
  const stacks = readdirSync(dir).filter((d) => existsSync(join(dir, d, 'stack.json')));
  assert.equal(stacks.length, 1, 'exactly one stack folder with a stack.json');
  const name = JSON.parse(readFileSync(join(dir, stacks[0], 'stack.json'), 'utf8')).stack;
  assert.equal(name, stacks[0], 'stack.json names its own folder');
  return name;
}

/** The template-owned files, as repo-relative posix paths. */
function templateFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      const rel = posix(relative(root, p));
      if (e.name === '.DS_Store' || e.name === 'node_modules' || rel === '.claude/worktrees' || rel === '.claude/settings.local.json') continue;
      if (e.isDirectory()) walk(p);
      else out.push(rel);
    }
  };
  walk(join(root, '.claude'));
  // README.md only while it is the template's stub; the project's README Ticket replaces it.
  for (const f of ROOT_FILES) if (existsSync(join(root, f)) && !(f === 'README.md' && !/PIPELINE\.md/.test(readFileSync(join(root, f), 'utf8').split('\n')[0]))) out.push(f);
  return out.sort();
}

/** The marker a file carries, by R-STACK-02's forms (plus B-26's markdown comment), or null. */
function markerOf(text, file) {
  const first = text.split('\n')[0];
  if (/\.json$/.test(file)) {
    try { const v = JSON.parse(text)['//']; return typeof v === 'string' && /^stack: (\S+)$/.test(v) ? v.slice(7) : null; } catch { return null; }
  }
  if (/\.md$/.test(file)) {
    const { data, hasFrontMatter } = parseFrontMatter(text);
    if (hasFrontMatter && data.metadata?.stack) return data.metadata.stack;
    return /^<!-- stack: (\S+)/.exec(first)?.[1] ?? null;
  }
  return /^(?:\/\/|#) stack: (\S+)\s*$/.exec(first)?.[1] ?? null;
}

const skillFolderOf = (f) => /^(\.claude\/skills\/[^/]+\/)/.exec(f)?.[1];

/** Every file carrying a marker, a marked skill folder counting once, as `<folder>/`. */
function markedEntries(root, stack) {
  const marked = new Set();
  for (const f of templateFiles(root)) {
    if (f.startsWith(`.claude/stack/${stack}/`) || f.startsWith('.claude/pipeline/test/')) continue;
    if (markerOf(readFileSync(join(root, f), 'utf8'), f) !== stack) continue;
    const folder = skillFolderOf(f);
    marked.add(folder && f === `${folder}SKILL.md` ? folder : f);
  }
  return [...marked].sort();
}

/** R-STACK-03's findings: `<file>:<line>: <text>` for each unmarked mention of the stack. */
function stackProblems(root) {
  const stack = stackName(root);
  const word = new RegExp(stack, 'i');
  const marked = new Set(markedEntries(root, stack));
  const markedSkills = new Set([...marked].filter((m) => m.endsWith('/')).map((m) => m.split('/')[2]));
  const servers = existsSync(join(root, '.mcp.json')) && marked.has('.mcp.json') ? Object.entries(JSON.parse(readFileSync(join(root, '.mcp.json'), 'utf8')).mcpServers || {}) : [];
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The settings.json forms that only repeat what the marked .mcp.json says (B-45).
  const mcpForms = servers.flatMap(([name, def]) => [
    new RegExp(`"mcp__${esc(name)}__[a-z_]+"`, 'g'),
    new RegExp(`"${esc(name)}"`, 'g'),
    new RegExp(`"Bash\\(${esc([def.command, ...(def.args || []).slice(0, -1)].join(' '))} \\*\\)"`, 'g'),
  ]);
  const problems = [];
  for (const f of templateFiles(root)) {
    if (f.startsWith(`.claude/stack/${stack}/`) || f.startsWith('.claude/pipeline/test/')) continue;
    const folder = skillFolderOf(f);
    if (marked.has(f) || (folder && marked.has(folder))) continue;
    const lines = readFileSync(join(root, f), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!word.test(line)) return;
      if (f.startsWith('.claude/agents/') && /^ {2}- ([a-z0-9-]+)\s*$/.test(line) && markedSkills.has(line.trim().slice(2))) return; // B-35
      if (f === 'CLAUDE.md' && line.trim() === `@.claude/stack/${stack}/CLAUDE.${stack}.md`) return; // B-45
      if (f === '.claude/settings.json' && !word.test(mcpForms.reduce((l, re) => l.replace(re, ''), line))) return; // B-45
      problems.push(`${f}:${i + 1}: ${line.trim()}`);
    });
  }
  return problems;
}

test('R-STACK-02: the [ng] files carry their marker, and no other file outside the stack folder does', () => {
  const stack = stackName(ROOT);
  for (const entry of NG) {
    const file = entry.endsWith('/') ? `${entry}SKILL.md` : entry;
    assert.ok(existsSync(join(ROOT, file)), `${file} exists`);
    assert.equal(markerOf(readFileSync(join(ROOT, file), 'utf8'), file), stack, `${file} carries the marker`);
  }
  assert.deepEqual(markedEntries(ROOT, stack), [...NG].sort(), "§7's [ng] marks are the complete list");
  // Each form, as R-STACK-02 gives it.
  assert.equal(markerOf('{ "//": "stack: x", "a": 1 }', 'a.json'), 'x');
  assert.equal(markerOf('---\nname: n\nmetadata:\n  stack: x\n---\nbody', 'a.md'), 'x');
  assert.equal(markerOf('// stack: x\nimport a from "b";', 'a.mjs'), 'x');
  assert.equal(markerOf('<!-- stack: x · note -->\ntext', 'a.md'), 'x');
  assert.equal(markerOf('// a comment about the stack: x\n', 'a.mjs'), null);
});

test('R-STACK-03: no template file outside the stack folder mentions the stack without its marker', () => {
  assert.deepEqual(stackProblems(ROOT), []);
});

test('R-STACK-03: the check catches an unmarked mention, and only the agreed exemptions pass', () => {
  const stack = stackName(ROOT);
  const dir = mkdtempSync(join(tmpdir(), 'stack-'));
  for (const p of ['.claude', ...ROOT_FILES.filter((f) => existsSync(join(ROOT, f)))]) cpSync(join(ROOT, p), join(dir, p), { recursive: true, filter: (src) => !src.includes(`${sep}worktrees`) && !src.includes(`${sep}node_modules`) });
  assert.deepEqual(stackProblems(dir), [], 'the copy starts clean');

  const Stack = stack[0].toUpperCase() + stack.slice(1);
  writeFileSync(join(dir, '.claude', 'skills', 'next', 'note.md'), `Uses ${Stack} signals.\n`);
  const agent = join(dir, '.claude', 'agents', 'implementer.md');
  writeFileSync(agent, readFileSync(agent, 'utf8').replace('# Implementer', `# Implementer\n\nWrite idiomatic ${Stack}.`));
  mkdirSync(join(dir, '.claude', 'skills', 'extra'));
  writeFileSync(join(dir, '.claude', 'skills', 'extra', 'SKILL.md'), `---\nname: extra\ndescription: d\n---\n- ${stack}-developer\n`);
  writeFileSync(join(dir, 'CLAUDE.md'), readFileSync(join(dir, 'CLAUDE.md'), 'utf8') + `\nRead the ${Stack} docs.\n`);
  const settings = join(dir, '.claude', 'settings.json');
  writeFileSync(settings, readFileSync(settings, 'utf8').replace('"Bash(npx husky *)",', `"Bash(npx husky *)", "Bash(npx @${stack}/core *)",`));
  const problems = stackProblems(dir);
  assert.deepEqual(problems.map((p) => p.split(':')[0]).sort(), ['.claude/agents/implementer.md', '.claude/settings.json', '.claude/skills/extra/SKILL.md', '.claude/skills/next/note.md', 'CLAUDE.md']);
  assert.ok(problems.some((p) => p.startsWith('.claude/settings.json:') && p.includes(`@${stack}/core`)), 'a settings line with another mention still fails, beside the exempt entries');
  assert.ok(problems.some((p) => p.startsWith(`CLAUDE.md:`) && p.endsWith(`Read the ${Stack} docs.`)), 'only the import line is exempt in CLAUDE.md');
});
