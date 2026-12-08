// guard-approvals (PreToolUse on Edit|Write|MultiEdit|Bash; template-spec R-HOOK-04).
// The approval blocks in specs/spec.md and specs/plan.md are the human's. This is a
// guardrail against an agent approving its own work by accident, not a security boundary.

import { isMain, readHookInput, block, targetPath, readOrNull, textAfterEdit } from '../pipeline/lib/hookio.mjs';
import { parseFrontMatter, approvalOf } from '../pipeline/lib/frontmatter.mjs';

const GUARDED = /(^|\/)specs\/(spec|plan)\.md$/;
const NAMED_IN_COMMAND = /specs\/(spec|plan)\.md/;

/** Remove heredoc bodies: the lines after `<<WORD` (or `<<-WORD`, quoted or not) up to WORD. */
export function stripHeredocs(command) {
  const lines = String(command).split('\n');
  const out = [];
  let pending = [];
  for (const line of lines) {
    if (pending.length) {
      if (line.replace(/^\t+/, '').trim() === pending[0]) pending.shift();
      continue;
    }
    out.push(line);
    for (const m of line.matchAll(/<<-?\s*(['"]?)([A-Za-z_][\w.-]*)\1/g)) pending.push(m[2]);
  }
  return out.join('\n');
}

/**
 * Split a shell line into simple commands of tokens. Text inside quotes stays one word
 * and is never read as an operator, so `-m "… <a@b>"` holds no redirect (B-55).
 * Tokens: {word} or {op} where op is a separator (; && || | & newline parens) or a
 * redirect (`>`, `>>`, `>|`, with any fd number; `>&` duplicates and is left out).
 */
export function shellCommands(command) {
  const text = stripHeredocs(command);
  const commands = [[]];
  let word = null;
  const push = (tok) => commands.at(-1).push(tok);
  const endWord = () => { if (word !== null) { push({ word }); word = null; } };
  const sep = () => { endWord(); if (commands.at(-1).length) commands.push([]); };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "'") { const j = text.indexOf("'", i + 1); word = (word ?? '') + text.slice(i + 1, j < 0 ? text.length : j); i = j < 0 ? text.length : j; continue; }
    if (c === '"') {
      let j = i + 1; let buf = '';
      while (j < text.length && text[j] !== '"') { if (text[j] === '\\' && j + 1 < text.length) { buf += text[j + 1]; j += 2; } else buf += text[j++]; }
      word = (word ?? '') + buf; i = j; continue;
    }
    if (c === '\\' && i + 1 < text.length) { word = (word ?? '') + text[i + 1]; i++; continue; }
    if (c === '#' && word === null) { while (i < text.length && text[i] !== '\n') i++; sep(); continue; }
    if (/\s/.test(c)) { if (c === '\n') sep(); else endWord(); continue; }
    if (c === ';' || c === '|' || c === '&' || c === '(' || c === ')' || c === '`') { sep(); if (text[i + 1] === c) i++; continue; }
    if (c === '>' || c === '<') {
      const fd = word !== null && /^\d+$/.test(word) ? word : null;
      if (fd !== null) word = null; else endWord();
      let op = c;
      if (text[i + 1] === '>' || text[i + 1] === '|') op += text[++i];
      if (text[i + 1] === '&') { i++; continue; } // >&2, 2>&1: a duplicate, not a file
      if (c === '>') push({ op: 'redirect' });
      else push({ op: 'input' });
      continue;
    }
    word = (word ?? '') + c;
  }
  endWord();
  return commands.filter((cmd) => cmd.length);
}

const guarded = (w) => GUARDED.test(String(w).replace(/^\.\//, ''));

/** The write a simple command makes to spec.md or plan.md, or null. */
function commandWrite(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].op === 'redirect' && tokens[i + 1]?.word && guarded(tokens[i + 1].word)) return 'a > or >> redirect';
  }
  const words = tokens.filter((t, i) => t.word !== undefined && tokens[i - 1]?.op === undefined).map((t) => t.word);
  while (words.length && /^[A-Za-z_]\w*=/.test(words[0])) words.shift(); // VAR=value prefixes
  const [cmd, ...args] = words;
  const name = (cmd || '').split('/').pop();
  const names = args.some(guarded);
  if (!names) return null;
  if (name === 'tee') return 'tee';
  if (name === 'sed' && args.some((a) => /^-[a-zA-Z]*i/.test(a) || a.startsWith('--in-place'))) return 'sed -i';
  if (name === 'mv') return 'mv';
  if (name === 'cp') return 'cp';
  if (name === 'git') {
    let j = 0;
    while (j < args.length && args[j].startsWith('-')) j += ['-C', '-c', '--git-dir', '--work-tree'].includes(args[j]) ? 2 : 1;
    if (args[j] === 'checkout' && args.slice(j + 1).includes('--')) return 'git checkout --';
    if (args[j] === 'restore') return 'git restore';
  }
  return null;
}

/** The write a Bash command makes to specs/spec.md or specs/plan.md (R-HOOK-04), or null. */
export function bashWriteOp(command) {
  if (!NAMED_IN_COMMAND.test(command)) return null;
  for (const tokens of shellCommands(command)) {
    const op = commandWrite(tokens);
    if (op) return op;
  }
  return null;
}

export function approvalChanged(before, after) {
  const a = JSON.stringify(approvalOf(parseFrontMatter(before ?? '').data));
  const b = JSON.stringify(approvalOf(parseFrontMatter(after ?? '').data));
  return a !== b;
}


async function main() {
  const input = await readHookInput();
  const tool = input.tool_name;
  if (tool === 'Bash') {
    const command = input.tool_input?.command || '';
    const op = bashWriteOp(command);
    if (op) {
      block(`guard-approvals: this command writes to specs/spec.md or specs/plan.md with ${op}. ` +
        'Change those files with the Edit tool, so the approval block stays the human\'s. Reading or committing them is fine.');
    }
    return;
  }
  if (!['Edit', 'Write', 'MultiEdit'].includes(tool)) return;
  const path = targetPath(input);
  if (!path || !GUARDED.test(path.replaceAll('\\', '/'))) return;
  const before = readOrNull(path);
  const after = textAfterEdit(tool, input.tool_input, before);
  if (approvalChanged(before, after)) {
    block('guard-approvals: this edit changes the approval block of ' + path.split('/').slice(-2).join('/') +
      '. Only the human fills in approved_by, approved_at and approved_version. Leave the block as it is and change the rest of the file.');
  }
}

if (isMain(import.meta.url)) await main();
