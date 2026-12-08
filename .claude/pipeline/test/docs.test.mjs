// Self-tests for the guides and fixed files (template-spec §5.18 DOC, §6.8). The DOC rows are
// `inspect`; these tests pin the parts other files rely on: the headings `ticket-mark ready`
// and `ac-trace` read, the line `/plan` finds the developer skill by, the MCP name
// `settings.json` enables, and the sections the agents and skills point to.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { implementsOf } from '../lib/markers.mjs';
import { fillReviewerSection } from '../lib/mark.mjs';
import { parseFrontMatter } from '../lib/frontmatter.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');
const STACK = readdirSync(join(ROOT, '.claude', 'stack')).find((d) => existsSync(join(ROOT, '.claude', 'stack', d, 'stack.json')));
const headings = (text, level) => text.split('\n').filter((l) => l.startsWith('#'.repeat(level) + ' ')).map((l) => l.slice(level + 1));

test('R-DOC-01: CLAUDE.md is short and generic: the rules, the glossary pointer, and the stack import last', () => {
  const text = read('CLAUDE.md');
  const lines = text.trim().split('\n');
  assert.ok(lines.length <= 30, `CLAUDE.md has ${lines.length} lines; every session and agent loads it`);
  assert.equal(lines.at(-1), `@.claude/stack/${STACK}/CLAUDE.${STACK}.md`);
  assert.ok(existsSync(join(ROOT, '.claude', 'stack', STACK, `CLAUDE.${STACK}.md`)), 'the imported file exists');
  assert.ok(text.includes('When a Pipeline term (Ticket, Halted Ticket, Spec Gap …) is unclear, read `.claude/pipeline/GLOSSARY.md`.'));
  for (const rule of [/main checkout stays on `main`/, /only through a Ticket PR, merged by a human/, /Only documents under `specs\/` are pushed straight to `main`/, /`approval` blocks .* belong to the human/, /Brief files .* read-only/, /in English/, /pipeline-status\.mjs/]) assert.match(text, rule);
});

test('R-DOC-02: the stack house rules name the developer skill /plan loads, and the rules R-DOC-02 lists', () => {
  const text = read('.claude', 'stack', STACK, `CLAUDE.${STACK}.md`);
  // /plan looks for "the stack's developer skill" in the house rules (B-25).
  const m = /The stack's developer skill is `([a-z0-9-]+)`: consult it before writing/.exec(text);
  assert.ok(m, 'the developer-skill line');
  const skill = join(ROOT, '.claude', 'skills', m[1], 'SKILL.md');
  assert.ok(existsSync(skill), `${m[1]} is a template skill`);
  assert.equal(parseFrontMatter(readFileSync(skill, 'utf8')).data.metadata?.stack, STACK);
  assert.match(read('.claude', 'skills', 'plan', 'SKILL.md'), /the stack's developer skill, the one the stack house rules \(imported by `CLAUDE\.md`\) tell you to consult before writing code/);
  for (const rule of [/get_best_practices/, /standalone/, /zoneless/, /signals/, /strict/i, /Vitest/, /npm only/i, /`0\.17\.4`/, /_page`\/`_limit`/, /before the router/, /relative base `\/api`/, /`\.env\.ports`/, /Test names cite AC IDs/, /Red commits type-check/, /pinned exactly/]) assert.match(text, rule);
});

test('R-DOC-03, R-DOC-14: PIPELINE.md has the eleven sections in order, and the Quick start steps in order', () => {
  const text = read('PIPELINE.md');
  assert.deepEqual(headings(text, 2), [
    '1. Quick start', '2. How it works', '3. At the Spec and Plan Gates', '4. At the PR Gate', '5. Halted Tickets and person-action Issues',
    '6. Guardrails, not a security boundary', '7. Cost', '8. Models', '9. Parallel work', '10. Disk use', '11. Customising',
  ]);
  const quick = text.slice(text.indexOf('## 1.'), text.indexOf('## 2.'));
  const at = ['Use this template', 'clone it', '`./init`', 'into `specs/`', 'trust this folder', 'MCP server from `.mcp.json`', '`/skills` once', 'Run `/next`'].map((s) => quick.indexOf(s));
  assert.ok(at.every((i, k) => i >= 0 && (k === 0 || i > at[k - 1])), `Quick start order: ${at}`);
  // The pointers other files make into it.
  for (const agent of ['scaffolder', 'implementer', 'reviewer']) assert.match(read('.claude', 'agents', `${agent}.md`), /PIPELINE\.md, Customising/);
  assert.match(text, /## 11\. Customising[\s\S]*`model:` line/);
  assert.match(text, /node --test '\.claude\/pipeline\/test\/\*\.test\.mjs'/, 'the exact self-test command (B-02)');
  for (const kind of ['spec', 'plan', 'conflict', 'ci', 'env', 'stuck', 'review-limit', 'no-report']) assert.ok(text.includes(`| \`${kind}\` |`), `halt kind ${kind}`);
});

test('R-DOC-15: the root .prettierignore covers specs/, the template files and the lockfile; .vscode/settings.json stops Markdown format-on-save; the kit carries no .prettierignore (B-59)', () => {
  const ignore = read('.prettierignore').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  for (const entry of ['specs/', '.claude/', 'CLAUDE.md', 'PIPELINE.md', '.mcp.json', 'init', '.github/pull_request_template.md', '.vscode/settings.json', 'package-lock.json']) {
    assert.ok(ignore.includes(entry), entry);
  }
  assert.equal(existsSync(join(ROOT, '.claude', 'stack', STACK, 'scaffold', '.prettierignore')), false, 'the kit no longer carries one');
  const vscode = JSON.parse(read('.vscode', 'settings.json'));
  assert.equal(vscode['[markdown]']?.['editor.formatOnSave'], false);
  assert.equal(vscode['[markdown]']?.['files.trimTrailingWhitespace'], false, 'an approval line keeps its trailing space');
  const scaffold = read('.claude', 'stack', STACK, 'scaffold', 'SCAFFOLD.md');
  assert.match(scaffold, /except\s+`README\.md`, `\.vscode\/`, `\.gitignore` and any `\.prettierignore`/);
});

test('R-DOC-06: .mcp.json holds only the CLI MCP, no flags, and settings.json enables exactly it', () => {
  const mcp = JSON.parse(read('.mcp.json'));
  const names = Object.keys(mcp.mcpServers);
  assert.equal(names.length, 1);
  assert.deepEqual(mcp.mcpServers[names[0]], { command: 'npx', args: ['-y', `@${STACK}/cli@22`, 'mcp'] });
  assert.deepEqual(JSON.parse(read('.claude', 'settings.json')).enabledMcpjsonServers, names);
});

test('R-DOC-06: settings.json allows only the MCP\'s two read tools, and denies the ones that start servers or run targets', () => {
  const server = Object.keys(JSON.parse(read('.mcp.json')).mcpServers)[0];
  const { allow, deny } = JSON.parse(read('.claude', 'settings.json')).permissions;
  const mcp = (list) => list.filter((e) => e.startsWith('mcp__'));
  assert.deepEqual(mcp(allow), [`mcp__${server}__get_best_practices`, `mcp__${server}__search_documentation`], 'no wildcard: the server also has devserver and run_target tools');
  assert.deepEqual(mcp(deny).sort(), ['devserver_start', 'devserver_stop', 'devserver_wait_for_build', 'run_target'].map((t) => `mcp__${server}__${t}`).sort(),
    'exact names, as Claude Code lists them (the server\'s dotted names become underscores)');
});

test('R-GIT-05, R-REVIEW-06: the PR template has the seven sections, its hints are HTML comments, and its headings are the ones the scripts read', () => {
  const text = read('.github', 'pull_request_template.md');
  assert.deepEqual(headings(text, 2), ['1. Ticket', '2. Summary', '3. Acceptance Criteria', '4. Visual check', '5. Deviations & decisions', '6. Reviewer', '7. How to try it']);
  const visible = text.replace(/<!--[\s\S]*?-->/g, '').split('\n').filter((l) => l.trim() && !l.startsWith('## '));
  assert.deepEqual(visible, [], 'every hint is inside an HTML comment');
  assert.equal(text.split('## ').length - 1, 7);
  for (const [, body] of text.split(/^## .*$/m).slice(1).entries()) assert.match(body, /<!--[\s\S]+-->/, 'each section has a hint');
  // ac-trace: the hint's own Implements example never counts.
  assert.equal(implementsOf(text).found, false);
  assert.deepEqual(implementsOf(text.replace('## 3. Acceptance Criteria\n', '## 3. Acceptance Criteria\n\nImplements: AC-DASH-01\n')).ids, ['AC-DASH-01']);
  // ticket-mark ready fills section 6 in place.
  const filled = fillReviewerSection(text, 'Passed in round 1: https://x/review');
  assert.equal(headings(filled, 2).length, 7);
  assert.match(filled, /## 6\. Reviewer\n\nPassed in round 1: https:\/\/x\/review\n\n## 7\. How to try it/);
  assert.match(text, /\/code-review <PR number> --comment/);
  // The agents copy it and fill section 1 as the hint shows.
  assert.match(text, /T-NN · Closes #N/);
});
