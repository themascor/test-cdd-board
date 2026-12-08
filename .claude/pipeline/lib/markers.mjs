// Every marker, label and status that pipeline-status reads (template-spec §6.5).
// One place formats and parses each, so a format lives in exactly one file.

export const LABEL_TICKET = 'pipeline:ticket';
export const LABEL_HALTED = 'pipeline:halted';
export const LABEL_REWORK = 'pipeline:rework';
export const LABEL_PERSON_ACTION = 'pipeline:person-action';
export const STATUS_CONTEXT = 'pipeline/reviewer';

/** Who writes a Pipeline comment (R-GIT-13). */
export const WRITERS = ['/build', 'pipeline-sync', 'scaffolder', 'implementer', 'reviewer'];

/**
 * The visible first line of every comment the Pipeline writes (R-GIT-13), after its
 * HTML marker when it has one, so the person tells the Pipeline's comments from theirs.
 */
export const writerLine = {
  format(writer) {
    if (!WRITERS.includes(writer)) throw new Error(`unknown writer: ${writer}`);
    return `**Pipeline · ${writer}**`;
  },
  /** True when a comment body is the Pipeline's: its first non-marker line is a writer line. */
  test(body) {
    const first = String(body || '').replace(/^\s*(?:<!--[\s\S]*?-->\s*)*/, '').split('\n')[0].trim();
    return /^\*\*Pipeline · (?:\/build|pipeline-sync|scaffolder|implementer|reviewer)\*\*/.test(first);
  },
};

/** A comment body: the marker (if any), the writer line, then the text. */
export function pipelineComment(marker, writer, text) {
  return `${marker ? `${marker}\n` : ''}${writerLine.format(writer)}\n\n${String(text).trim()}\n`;
}

/** The person's send-back (R-BUILD-20): a PR comment whose first line starts with /rework. */
export const reworkRequest = {
  test: (body) => /^\s*\/rework\b/.test(String(body || '')),
  /** The instructions after `/rework` (the rest of the comment). */
  text: (body) => String(body || '').replace(/^\s*\/rework\b[ \t]*/, '').trim(),
};

export const AGENT_KINDS = ['spec', 'plan', 'conflict', 'ci', 'env', 'stuck'];
export const HALT_KINDS = [...AGENT_KINDS, 'review-limit', 'no-report'];

import { AC_ID } from './markdown.mjs';

const T = '(T-\\d{2,})';

export const planTicket = {
  format: ({ ticket, planVersion, hash }) => `<!-- plan-ticket: ${ticket} plan-version: ${planVersion} hash: ${hash} -->`,
  parse(text) {
    const m = new RegExp(`<!-- plan-ticket: ${T} plan-version: (\\S+) hash: ([0-9a-f]{12}) -->`).exec(text || '');
    return m ? { ticket: m[1], planVersion: m[2], hash: m[3] } : null;
  },
};

export const planSync = {
  format: ({ ticket, planVersion }) => `<!-- plan-sync: ${ticket} plan-version: ${planVersion} -->`,
  parse(text) {
    const m = new RegExp(`<!-- plan-sync: ${T} plan-version: (\\S+) -->`).exec(text || '');
    return m ? { ticket: m[1], planVersion: m[2] } : null;
  },
};

export const pipelineReview = {
  format: ({ ticket, round }) => `<!-- pipeline-review: ${ticket} round ${round} -->`,
  parse(text) {
    const m = new RegExp(`<!-- pipeline-review: ${T} round (\\d+) -->`).exec(text || '');
    return m ? { ticket: m[1], round: Number(m[2]) } : null;
  },
};

export const pipelineHalt = {
  format({ ticket, kind }) {
    if (!HALT_KINDS.includes(kind)) throw new Error(`unknown halt kind: ${kind}`);
    return `<!-- pipeline-halt: ${ticket} kind: ${kind} -->`;
  },
  parse(text) {
    const m = new RegExp(`<!-- pipeline-halt: ${T} kind: ([a-z-]+) -->`).exec(text || '');
    return m && HALT_KINDS.includes(m[2]) ? { ticket: m[1], kind: m[2] } : null;
  },
};

export const pipelineAdopt = {
  format: ({ ticket }) => `<!-- pipeline-adopt: ${ticket} -->`,
  parse(text) {
    const m = new RegExp(`<!-- pipeline-adopt: ${T} -->`).exec(text || '');
    return m ? { ticket: m[1] } : null;
  },
};

export const pipelineStopped = {
  format: ({ ticket }) => `<!-- pipeline-stopped: ${ticket} -->`,
  parse(text) {
    const m = new RegExp(`<!-- pipeline-stopped: ${T} -->`).exec(text || '');
    return m ? { ticket: m[1] } : null;
  },
};

export const pipelineRework = {
  format({ ticket, by }) {
    if (by !== 'person' && by !== 'pipeline') throw new Error(`unknown rework source: ${by}`);
    return `<!-- pipeline-rework: ${ticket} by: ${by} -->`;
  },
  parse(text) {
    const m = new RegExp(`<!-- pipeline-rework: ${T} by: (person|pipeline) -->`).exec(text || '');
    return m ? { ticket: m[1], by: m[2] } : null;
  },
};

export const personAction = {
  format: ({ ticket }) => `<!-- pipeline-person-action: ${ticket} -->`,
  parse(text) {
    const m = new RegExp(`<!-- pipeline-person-action: ${T} -->`).exec(text || '');
    return m ? { ticket: m[1] } : null;
  },
};

/** The `pipeline/reviewer` status description (reading RT-03). */
export const reviewerStatus = {
  format: ({ ticket, round, hash }) => `${ticket} round ${round} entry ${hash}`,
  parse(description) {
    const m = new RegExp(`^${T} round (\\d+) entry ([0-9a-f]{12})$`).exec(description || '');
    return m ? { ticket: m[1], round: Number(m[2]), hash: m[3] } : null;
  },
};

/** PR section 6, written by `ticket-mark ready`. */
export const reviewerSection = {
  format: ({ round, url }) => `Passed in round ${round}: ${url}`,
  parse(text) {
    const m = /Passed in round (\d+): (\S+)/.exec(text || '');
    return m ? { round: Number(m[1]), url: m[2] } : null;
  },
};

/** The `Pipeline-Agent:` commit trailer (R-GIT-12). */
export const agentTrailer = {
  format: ({ agent, ticket }) => `Pipeline-Agent: ${agent} ${ticket}`,
  parse(message) {
    const m = new RegExp(`^Pipeline-Agent: (scaffolder|implementer) ${T}\\s*$`, 'm').exec(message || '');
    return m ? { agent: m[1], ticket: m[2] } : null;
  },
};

/** The fixed first line of each report block (§6.4). */
export const reportLine = {
  builder: /^Ticket: (T-\d{2,}) · PR: #(\d+) · Result: (done|blocked)\s*$/m,
  reviewer: /^Ticket: (T-\d{2,}) · PR: #(\d+) · Verdict: (pass|changes)\s*$/m,
  blockedOn: /^Blocked on: ([a-z-]+): (.+)$/m,
  needsFromYou: /^Needs from you: (.+)$/m,
  skills: /^Skills: (.+)$/m,
};

/**
 * The PR body's `Implements:` line (§6.8 section 3), HTML comments ignored so the
 * template's own hint never counts. {found, ids, none}: `none` when it says "none".
 */
export function implementsOf(body) {
  const text = (body || '').replace(/<!--[\s\S]*?-->/g, '');
  const m = /^\s*(?:\*\*)?Implements:(?:\*\*)?(.*)$/m.exec(text);
  if (!m) return { found: false, ids: [], none: false };
  const ids = [...new Set(m[1].match(AC_ID) || [])];
  return { found: true, ids, none: !ids.length && /\bnone\b/i.test(m[1]) };
}
