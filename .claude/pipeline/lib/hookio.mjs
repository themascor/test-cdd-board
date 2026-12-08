// Shared plumbing for Claude Code hooks (template-spec R-HOOK-02).
// A hook reads one JSON object on stdin. To block, it exits 2 with a reason on
// stderr that names the rule and what to do instead.

import { resolve, isAbsolute } from 'node:path';
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** True when the module at `url` is the script node was started with. */
export function isMain(url) {
  if (!process.argv[1]) return false;
  try { return url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; }
}

/** Read and parse the hook input from stdin ({} when empty or invalid). */
export async function readHookInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return {}; }
}

/** Block the tool call (or the stop) with a reason, and exit 2. */
export function block(reason) {
  process.stderr.write(reason.trim() + '\n');
  process.exit(2);
}

/** The project root the hook runs for. */
export function projectDir(input = {}) {
  return process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
}

/** The absolute path an Edit/Write/MultiEdit/NotebookEdit call targets, or null. */
export function targetPath(input) {
  const ti = input.tool_input || {};
  const p = ti.file_path || ti.notebook_path || null;
  if (!p) return null;
  return isAbsolute(p) ? resolve(p) : resolve(input.cwd || process.cwd(), p);
}

/** Read a file, or null. */
export function readOrNull(path) {
  try { return readFileSync(path, 'utf8'); } catch { return null; }
}

/** The text an Edit, Write or MultiEdit call would leave behind, given the current text. */
export function textAfterEdit(toolName, toolInput, before) {
  const ti = toolInput || {};
  if (toolName === 'Write') return ti.content ?? '';
  const apply = (text, { old_string = '', new_string = '', replace_all = false }) =>
    replace_all ? text.split(old_string).join(new_string) : text.replace(old_string, () => new_string);
  if (toolName === 'Edit') return apply(before ?? '', ti);
  if (toolName === 'MultiEdit') return (ti.edits || []).reduce(apply, before ?? '');
  return before;
}

/** The last assistant text from the hook input, or from the transcript JSONL. */
export function lastAssistantMessage(input) {
  if (typeof input.last_assistant_message === 'string') return input.last_assistant_message;
  const transcript = input.agent_transcript_path || input.transcript_path;
  const text = transcript ? readOrNull(transcript) : null;
  if (!text) return '';
  const lines = text.trim().split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const entry = JSON.parse(lines[i]);
      const msg = entry.message || entry;
      if ((entry.type === 'assistant' || msg.role === 'assistant') && msg.content) {
        const content = Array.isArray(msg.content) ? msg.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : String(msg.content);
        if (content.trim()) return content;
      }
    } catch { /* skip malformed line */ }
  }
  return '';
}
