// guard-stage (PreToolUse, declared in the /plan and /build skill front matter;
// template-spec R-HOOK-07, O-04). Usage: node guard-stage.mjs plan|build
// Until its Gate is passed, a Stage can only run pipeline-status. Reads local files
// only, with no network call.

import { join } from 'node:path';
import { isMain, readHookInput, block, projectDir, readOrNull } from '../pipeline/lib/hookio.mjs';
import { parseSpec, specApproved } from '../pipeline/lib/spec.mjs';
import { parsePlan, planApproved } from '../pipeline/lib/plan.mjs';

const GUARDED_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'Agent', 'Task', 'Bash']);
const STATUS_ONLY = /^\s*node\s+(?:"?\$CLAUDE_PROJECT_DIR"?\/)?\.claude\/pipeline\/pipeline-status\.mjs(\s+--(json|hook|mine\s+\S+))*\s*$/;

/** Why the Stage may not act yet, or null when it may (pure; exported for tests). */
export function stageBlocked(stage, specText, planText) {
  const spec = specText ? parseSpec(specText) : null;
  if (!spec || !specApproved(spec)) {
    return stage === 'plan'
      ? 'the Spec is not approved (its approval block must name the current version, with no open question)'
      : 'the Spec is not approved';
  }
  if (stage === 'build') {
    const plan = planText ? parsePlan(planText) : null;
    if (!plan || !planApproved(plan, spec.version)) {
      return 'the Plan is not approved and current: the Plan went stale or was never approved';
    }
  }
  return null;
}

export function allowedAnyway(toolName, toolInput) {
  return toolName === 'Bash' && STATUS_ONLY.test(toolInput?.command || '');
}

async function main() {
  const stage = process.argv[2];
  if (stage !== 'plan' && stage !== 'build') return;
  const input = await readHookInput();
  if (!GUARDED_TOOLS.has(input.tool_name) || allowedAnyway(input.tool_name, input.tool_input)) return;
  const root = projectDir(input);
  const reason = stageBlocked(stage, readOrNull(join(root, 'specs', 'spec.md')), readOrNull(join(root, 'specs', 'plan.md')));
  if (!reason) return;
  const after = stage === 'build'
    ? 'Stop here and say so: do not retry. Running agents finish on their own. Print `node .claude/pipeline/pipeline-status.mjs` and end with the pause block.'
    : 'Stop here: print `node .claude/pipeline/pipeline-status.mjs` and end with the pause block.';
  block(`guard-stage: /${stage} can't act because ${reason}. ${after}`);
}

if (isMain(import.meta.url)) await main();
