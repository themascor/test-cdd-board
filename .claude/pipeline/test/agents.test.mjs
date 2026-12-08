// Self-tests for the three agents in .claude/agents/ (template-spec §5.8 AGENT, §5.15
// MODEL, §6.6) and the agent-side hooks and script options they rely on.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';

import { splitFrontMatter } from '../lib/frontmatter.mjs';
import { reportLine, AGENT_KINDS } from '../lib/markers.mjs';
import { listening } from '../lib/ports.mjs';
import { stopServers } from '../lib/worktree.mjs';
import { marksReady } from '../../hooks/path-guard.mjs';
import { declaresUntypedWip, reportProblems } from '../../hooks/report-check.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLAUDE = join(HERE, '..', '..');
const AGENTS = join(CLAUDE, 'agents');
const NAMES = ['implementer', 'reviewer', 'scaffolder'];
const BUILDERS = ['scaffolder', 'implementer'];
const ALIASES = ['opus', 'sonnet', 'fable']; // R-MODEL-01's list

// ---------- a YAML subset, enough for agent front matter ----------
// Block maps and lists by indentation, `- key:` list items holding maps, flow lists
// (`["a", "b"]`), quoted scalars and `#` comments. The lib parser (R-TEST-03) handles
// only the flat keys of specs/*.md, so the agent shapes are read here.

function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).trimEnd();
  }
  return line.trimEnd();
}

function scalar(raw) {
  const s = raw.trim();
  if (s.startsWith('[') && s.endsWith(']')) {
    const items = s.slice(1, -1).match(/"(?:\\.|[^"\\])*"|'[^']*'|[^,]+/g) || [];
    return items.map((x) => scalar(x)).filter((x) => x !== '');
  }
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
  if (s === 'true' || s === 'false') return s === 'true';
  if (/^\d+$/.test(s)) return Number(s);
  return s;
}

export function parseYaml(text) {
  const lines = text.split('\n').map(stripComment).filter((l) => l.trim())
    .map((l) => ({ indent: l.length - l.trimStart().length, text: l.trim() }));
  let i = 0;
  function block(indent) {
    if (lines[i].text.startsWith('- ')) {
      const list = [];
      while (i < lines.length && lines[i].indent === indent && lines[i].text.startsWith('- ')) {
        const rest = lines[i].text.slice(2);
        if (/^[\w$-]+:(\s|$)/.test(rest)) { lines[i] = { indent: indent + 2, text: rest }; list.push(block(indent + 2)); }
        else { list.push(scalar(rest)); i++; }
      }
      return list;
    }
    const map = {};
    while (i < lines.length && lines[i].indent === indent) {
      const m = /^([\w$-]+):(?:\s+(.*))?$/.exec(lines[i].text);
      if (!m) throw new Error(`can't parse: ${lines[i].text}`);
      i++;
      if (m[2] !== undefined && m[2] !== '') map[m[1]] = scalar(m[2]);
      else map[m[1]] = i < lines.length && lines[i].indent > indent ? block(lines[i].indent) : null;
    }
    return map;
  }
  return lines.length ? block(lines[0].indent) : {};
}

function agent(name) {
  const text = readFileSync(join(AGENTS, `${name}.md`), 'utf8');
  const { raw, body, hasFrontMatter } = splitFrontMatter(text);
  assert.ok(hasFrontMatter, `${name}: front matter`);
  return { text, raw, body, fm: parseYaml(raw) };
}

const listOf = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean));
const commandsOf = (entries) => (entries || []).flatMap((e) => (e.hooks || []).map((h) => ({ matcher: e.matcher ?? null, type: h.type, command: h.command })));

test('the YAML subset reads nested maps, list items holding maps, flow lists and comments', () => {
  const y = parseYaml('a: 1 # note\nb: "x # y"\nlist:\n  - one\n  - k: v\n    deep:\n      flow: ["-y", \'b\', c]\nhooks:\n  Stop:\n    - hooks:\n        - type: command\n          command: node "$X/y.mjs" arg\n');
  assert.deepEqual(y, { a: 1, b: 'x # y', list: ['one', { k: 'v', deep: { flow: ['-y', 'b', 'c'] } }], hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node "$X/y.mjs" arg' }] }] } });
});

// ---------- the roster ----------

test('R-AGENT-01: .claude/agents holds exactly scaffolder, implementer and reviewer', () => {
  const files = readdirSync(AGENTS).filter((f) => f !== '.DS_Store').sort();
  assert.deepEqual(files, NAMES.map((n) => `${n}.md`));
  for (const name of NAMES) assert.equal(agent(name).fm.name, name);
});

test('R-AGENT-02: each description says the agent is used only when /build dispatches it, and names its inputs', () => {
  for (const name of NAMES) {
    const d = agent(name).fm.description;
    assert.match(d, /Use only when \/build dispatches /, name);
    for (const input of name === 'reviewer' ? ['T-NN', 'PR number', 'worktree path'] : ['Issue number', 'worktree path', 'branch', 'ports']) {
      assert.ok(d.includes(input), `${name} description names ${input}`);
    }
  }
  assert.match(agent('scaffolder').fm.description, /T-01/);
});

// ---------- front matter, §6.6 ----------

const SIX_SIX = {
  scaffolder: { model: 'opus', effort: 'high', maxTurns: 125, permissionMode: 'acceptEdits', skills: ['angular-new-app', 'angular-developer'] },
  implementer: { model: 'sonnet', effort: 'high', maxTurns: 175, permissionMode: 'acceptEdits', skills: ['angular-developer', 'pipeline-tdd', 'visual-check'] },
  reviewer: { model: 'opus', effort: 'high', maxTurns: 75, permissionMode: 'default', skills: ['angular-developer', 'pipeline-codebase-design', 'visual-check'] },
};
const GUARD = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/path-guard.mjs"';
const REPORT = (name) => `node "$CLAUDE_PROJECT_DIR/.claude/hooks/report-check.mjs" ${name}`;

test('R-AGENT-04: model, effort, maxTurns, permissionMode, skills and hooks are as in §6.6, background is true, and memory, isolation, omitClaudeMd and tools are unset', () => {
  for (const name of NAMES) {
    const { fm } = agent(name);
    const want = SIX_SIX[name];
    for (const key of ['model', 'effort', 'maxTurns', 'permissionMode']) assert.equal(fm[key], want[key], `${name} ${key}`);
    assert.deepEqual(fm.skills, want.skills, `${name} skills`);
    assert.equal(fm.background, true, `${name} background`);
    for (const key of ['memory', 'isolation', 'omitClaudeMd', 'tools']) assert.equal(key in fm, false, `${name} sets ${key}`);
    assert.deepEqual(Object.keys(fm.hooks).sort(), ['PreToolUse', 'Stop'], `${name} hook events`);
    assert.deepEqual(commandsOf(fm.hooks.Stop), [{ matcher: null, type: 'command', command: REPORT(name) }], `${name}: the report check runs as its Stop hook`);
    // The path guard, which also blocks the ready commands (A-15's fallback): on edits and
    // Bash for the builders, on Bash for the reviewer (its edit tools are denied outright).
    const matcher = BUILDERS.includes(name) ? 'Edit|Write|MultiEdit|NotebookEdit|Bash' : 'Bash';
    assert.deepEqual(commandsOf(fm.hooks.PreToolUse), [{ matcher, type: 'command', command: GUARD }], `${name}: the path guard`);
  }
});

test('R-AGENT-03: disallowedTools denies Agent, WebSearch and WebFetch (the reviewer also the edit tools), and no Bash pattern, since one removes the whole Bash tool (A-15)', () => {
  for (const name of NAMES) {
    const denied = listOf(agent(name).fm.disallowedTools).sort();
    const want = ['Agent', 'WebSearch', 'WebFetch', ...(name === 'reviewer' ? ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'] : [])].sort();
    assert.deepEqual(denied, want, name);
    assert.ok(denied.every((t) => !t.startsWith('Bash')), `${name}: no Bash(...) entry`);
  }
  for (const cmd of ['gh pr ready 12', 'cd /p/.claude/worktrees/T-02 && gh pr ready', 'gh pr ready --undo 3', 'node .claude/pipeline/ticket-mark.mjs ready T-02', 'cd /x && node "/p/.claude/pipeline/ticket-mark.mjs" ready T-02', 'bash -c "gh pr ready 4"']) {
    assert.equal(marksReady(cmd), true, cmd);
  }
  for (const cmd of ['gh pr view 12', 'gh pr checks 12 --watch', 'node .claude/pipeline/ticket-mark.mjs review T-02 --verdict pass --body-file -', 'npm run e2e', 'gh pr edit 3 --body-file b.md']) {
    assert.equal(marksReady(cmd), false, cmd);
  }
});

test('R-AGENT-05: every agent declares the Playwright MCP inline, pinned to one exact version with --isolated --headless and the default browser; the main session has none', () => {
  const pins = new Set();
  for (const name of NAMES) {
    const servers = agent(name).fm.mcpServers;
    assert.ok(Array.isArray(servers) && servers.length === 1, `${name}: one MCP server`);
    const pw = servers[0].playwright;
    assert.ok(pw, `${name}: the server is named playwright`);
    assert.equal(pw.type, 'stdio');
    assert.equal(pw.command, 'npx');
    const [yes, pkg, ...flags] = pw.args;
    assert.equal(yes, '-y');
    const m = /^@playwright\/mcp@(\d+\.\d+\.\d+)$/.exec(pkg);
    assert.ok(m, `${name}: ${pkg} is an exact version, never latest or a range`);
    pins.add(m[1]);
    assert.deepEqual(flags, ['--isolated', '--headless'], `${name}: flags (no --browser, so the system Chrome channel)`);
  }
  assert.equal(pins.size, 1, `the three pins differ: ${[...pins].join(', ')}`);
  // The main session: no Playwright MCP server or tool permission (`npx playwright` for tests is fine).
  assert.doesNotMatch(readFileSync(join(CLAUDE, 'settings.json'), 'utf8'), /mcp__playwright|@playwright\/mcp|"playwright"/, 'settings.json');
  const mcpJson = join(CLAUDE, '..', '.mcp.json');
  if (existsSync(mcpJson)) assert.doesNotMatch(readFileSync(mcpJson, 'utf8'), /playwright/i, '.mcp.json');
});

// ---------- models ----------

test('R-MODEL-01: agents and settings name model aliases only, never a full model ID or inherit', () => {
  for (const name of NAMES) {
    const { fm, raw } = agent(name);
    assert.ok(ALIASES.includes(fm.model), `${name}: model ${fm.model}`);
    assert.equal(raw.match(/^model:/gm).length, 1, `${name}: one model key`);
  }
  const settings = JSON.parse(readFileSync(join(CLAUDE, 'settings.json'), 'utf8'));
  assert.ok(ALIASES.includes(settings.model), `settings.json model ${settings.model}`);
  for (const file of [...NAMES.map((n) => join(AGENTS, `${n}.md`)), join(CLAUDE, 'settings.json')]) {
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /claude-(opus|sonnet|haiku|fable)-\d|\binherit\b/, `${file} names a full model ID or inherit`);
  }
  assert.equal('CLAUDE_CODE_SUBAGENT_MODEL' in (settings.env || {}), false, 'settings.json sets no subagent model');
});

test('R-MODEL-03: scaffolder opus/high, implementer sonnet/high, reviewer opus/high', () => {
  const got = Object.fromEntries(NAMES.map((n) => [n, `${agent(n).fm.model}/${agent(n).fm.effort}`]));
  assert.deepEqual(got, { scaffolder: 'opus/high', implementer: 'sonnet/high', reviewer: 'opus/high' });
});

// ---------- bodies ----------

const fencedBlocks = (body) => [...body.matchAll(/^```\n([\s\S]*?)^```$/gm)].map((m) => m[1]);

test('R-AGENT-08: each body ends on its report block, in the exact form the report check accepts', () => {
  for (const name of NAMES) {
    const { body } = agent(name);
    const block = fencedBlocks(body).find((b) => b.startsWith('Ticket: T-'));
    assert.ok(block, `${name}: a report block`);
    const first = block.split('\n')[0];
    if (name === 'reviewer') {
      assert.equal(first, 'Ticket: T-NN · PR: #N · Verdict: pass | changes');
      assert.match(block, /^Review: /m);
      assert.ok(reportLine.reviewer.test('Ticket: T-03 · PR: #9 · Verdict: changes'));
    } else {
      const t = name === 'scaffolder' ? 'T-01' : 'T-NN';
      assert.equal(first, `Ticket: ${t} · PR: #N · Result: done | blocked`);
      assert.match(block, /^Implements: AC-…/m);
      assert.match(block, /^Blocked on: <kind>: <one line>/m);
      // The kinds table lists exactly the kinds the report check accepts.
      const kinds = [...body.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]);
      assert.deepEqual(kinds, AGENT_KINDS, `${name}: kinds table`);
    }
    assert.match(body, /Your final message ends with this block, and nothing after it/, name);
  }
});

test('R-AGENT-12: the builders commit WIP that type-checks, and otherwise declare it in words the report check recognises', () => {
  for (const name of BUILDERS) {
    const { body } = agent(name);
    assert.match(body, /`wip: <what>`/, name);
    const phrase = /"(WIP doesn't type-check)"/.exec(body)?.[1];
    assert.ok(phrase, `${name}: names the declaration`);
    const { report } = reportProblems(name, `Ticket: T-02 · PR: #4 · Result: blocked\nImplements: AC-X-01\nBlocked on: stuck: tried three fixes; ${phrase}`);
    assert.equal(declaresUntypedWip(report), true, name);
  }
});

test('R-AGENT-06: every agent runs git as git -C <wt>, never after a cd, which Claude Code stops at a prompt (fact A-25 false for git)', () => {
  for (const name of [...BUILDERS, 'reviewer']) {
    const { body } = agent(name);
    assert.match(body, /Git is the exception: run every git command as `git -C <wt> …`, never after a `cd`/, name);
    const spans = body.match(/`[^`\n]*\bgit [^`\n]*`/g) || [];
    for (const span of spans) {
      if (span === '`git stash`') continue;
      assert.doesNotMatch(span, /cd [^`]*&& git |(?:^`|&& )git (?!-C <wt> )/, `${name}: ${span}`);
    }
  }
});

test('builder bodies: Bash from the worktree, the trailer on every commit, the claim first, CI owned, the stuck procedure', () => {
  for (const name of BUILDERS) {
    const { body } = agent(name);
    assert.match(body, /Start every Bash call with `cd <wt> &&`/, `${name}: R-AGENT-06`);
    assert.match(body, /edit files by their absolute path under `<wt>`/, `${name}: R-AGENT-06`);
    assert.match(body, new RegExp(`-m "Pipeline-Agent: ${name} T-(NN|01)"`), `${name}: R-GIT-12`);
    assert.match(body, /chore: start T-(NN|01)/, `${name}: R-AGENT-07`);
    assert.match(body, /gh pr create --draft/, `${name}: R-AGENT-07`);
    assert.match(body, /timeout 540 gh pr checks <PR> --watch --interval 10/, `${name}: R-AGENT-09, A-09`);
    assert.match(body, /gh run rerun <run> --failed/, `${name}: R-AGENT-09`);
    assert.match(body, /run the same command once more\. Leave `\.lock` files where they are/, `${name}: R-AGENT-11`);
    assert.match(body, /ticket-worktree\.mjs --stop-servers T-(NN|01)/, `${name}: R-AGENT-14`);
    assert.match(body, /Never stop a process with `pkill`, `killall` or `kill`/, `${name}: R-AGENT-14 (B-64)`);
    assert.match(body, /Never close and reopen the PR, and never push an empty commit, to start CI/, `${name}: R-AGENT-09 (B-67)`);
    assert.match(body, /`git -C <wt> diff --cached` and `git -C <wt> show :<path>`\. Never `git stash`/, `${name}: R-GIT-10 (B-71)`);
    assert.match(body, /wip: adopted uncommitted work from the stopped agent/, `${name}: R-BUILD-16 (B-65)`);
    assert.match(body, /Needs from you: <what, and when>/, `${name}: R-BUILD-21 (B-74)`);
    assert.match(body, /`\/rework` comment with `request: true`/, `${name}: R-BUILD-08 (B-62)`);
  }
  const impl = agent('implementer').body;
  assert.match(impl, /## When a test won't go green/, 'R-AGENT-10');
  assert.match(impl, /at most three distinct fixes, one commit each/, 'R-AGENT-10');
  assert.match(impl, /git -C <wt> merge --abort/, 'R-AGENT-13');
  assert.match(agent('scaffolder').body, /SCAFFOLD\.md/, 'R-AGENT-18');
});

test('reviewer body: the nine checklist items in order, the bar, the three body sections and the security fallback', () => {
  const { body } = agent('reviewer');
  const checklist = body.slice(body.indexOf('**Work the checklist**'), body.indexOf('Done when: all nine items'));
  const items = [...checklist.matchAll(/^   \d\. \*\*([^:*]+):?\*\*/gm)].map((m) => m[1].replace(/\.$/, ''));
  assert.deepEqual(items, ['PR body complete', 'CI green', 'Each AC met and verified as its Verify column says', 'Conforms', 'Deviations disclosed and justified', 'Test-first evidence', 'Code quality', 'Security', 'Visual'], 'R-REVIEW-01');
  for (const h of ['### Blocking', '### Nits', '### Visual']) assert.ok(body.includes(h), h);
  assert.match(body, /`changes` if and only if there is at least one blocking finding/, 'R-REVIEW-02');
  assert.match(body, /call the Skill tool with `security-review`/, 'R-REVIEW-05, A-02');
  assert.match(body, /## Security checklist/, 'R-REVIEW-05');
  assert.match(body, /ticket-mark\.mjs review T-NN --verdict pass\|changes --body-file -/, 'R-REVIEW-03');
  assert.match(body, /Your verdict is always `pass` or `changes`/, 'R-REVIEW-10');
  assert.match(body, /`AD`s \*\*one by one\*\*/, 'R-REVIEW-01 item 4 (B-68)');
  assert.match(body, /\*\*Round 2 and later\*\*[^\n]*is a nit/, 'R-REVIEW-02 (B-68)');
  assert.match(body, /`wip: adopted uncommitted work from the stopped agent` that Deviations & decisions names is explained/, 'R-REVIEW-09 (B-65)');
});

test('stack markers in .claude/agents/: the scaffolder carries metadata.stack, and the others name the stack only in their skills list', () => {
  assert.equal(agent('scaffolder').fm.metadata?.stack, 'angular');
  for (const name of ['implementer', 'reviewer']) {
    const { text, fm } = agent(name);
    assert.equal(fm.metadata, undefined, name);
    const lines = text.split('\n').filter((l) => /angular/i.test(l));
    assert.ok(lines.length > 0 && lines.every((l) => /^  - angular-[a-z-]+$/.test(l)), `${name} mentions the stack outside its skills list: ${lines.join(' | ')}`);
  }
});

// ---------- ticket-worktree --stop-servers ----------

function freePort() {
  return new Promise((resolve) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
}

test('R-AGENT-14: ticket-worktree --stop-servers stops what listens on the worktree\'s ports, and leaves other ports alone', { skip: spawnSync('lsof', ['-v']).error ? 'lsof not installed' : false }, async () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'stop-')));
  const [app, api, other] = [await freePort(), await freePort(), await freePort()];
  const listen = (port) => spawn(process.execPath, ['-e', `require('node:net').createServer().listen(${port}, '127.0.0.1'); setTimeout(() => {}, 60000)`], { stdio: 'ignore' });
  const children = [listen(app), listen(other)];
  try {
    const wt = join(root, '.claude', 'worktrees', 'T-07');
    mkdirSync(wt, { recursive: true });
    writeFileSync(join(wt, '.env.ports'), `PORT=${app}\nAPI_PORT=${api}\n`);
    for (let i = 0; i < 50 && !(await listening(app) && await listening(other)); i++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(await listening(app), true, 'the app port is busy before');
    const result = await stopServers(root, 'T-07');
    assert.deepEqual(result.stopped.map((s) => s.port), [app], 'only the busy worktree port is reported');
    assert.equal(await listening(app), false, 'the app port is free after');
    assert.equal(await listening(other), true, 'a port outside the worktree is left alone');
    const cli = spawnSync(process.execPath, [join(CLAUDE, 'pipeline', 'ticket-worktree.mjs'), '--stop-servers', 'T-07', '--root', root], { encoding: 'utf8' });
    assert.equal(cli.status, 0, cli.stderr);
    assert.deepEqual(JSON.parse(cli.stdout), { ticket: 'T-07', stopped: [] });
    const bad = spawnSync(process.execPath, [join(CLAUDE, 'pipeline', 'ticket-worktree.mjs'), '--stop-servers', 'seven', '--root', root], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
  } finally {
    for (const c of children) c.kill('SIGKILL');
    rmSync(root, { recursive: true, force: true });
  }
});
