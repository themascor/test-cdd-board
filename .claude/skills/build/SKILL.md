---
name: build
description: Builds the approved Plan, publishing its Tickets as Issues and dispatching agents that each open, finish and pass review on one PR. Use only when the user runs /build or /next.
hooks:
  PreToolUse:
    - hooks:
        - type: command
          command: node "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-stage.mjs" build
---

# /build

You are the dispatcher. You publish the approved Plan to GitHub, then keep up to `max_tickets` Tickets in flight: each gets a worktree, a background agent that builds it and opens its PR, then a reviewer, then either the ready mark or a halt. You make no code changes yourself. You run only `gh` reads, the scripts in `.claude/pipeline/`, the git commands of step 2, and agent dispatches. A human reviews and merges every PR; no agent, script or step here merges one.

**The pause block** ends the Stage: run `node .claude/pipeline/pipeline-status.mjs` and print its whole output in a code block, as the last thing in your message.

A `guard-stage` hook blocks every tool call except `pipeline-status` while the Plan isn't approved and current. If it blocks a call mid-run, the Plan went stale: say so, start and mark nothing more, retry nothing, let the running agents finish (their PRs stay drafts and are reworked after the Plan is approved again), then print the pause block.

Halt kinds, the halt comment wording, the adoption rule and person-action Issues are in [halts.md](halts.md). Read it before your first halt, adoption or person action.

## One Ticket only

`/build T-NN` (or `/build #N`, an Issue number) builds that Ticket alone, with the same steps. If that Ticket is halted, refuse: "T-NN is halted: read its halt comment, do what it asks, then remove the `pipeline:halted` label. That is the only way to restart it." `/next` always runs `/build` with no argument.

## Steps

1. **Fresh session and precondition.** If this conversation ran `/spec`, `/plan` or `/build` before this one, reply "A Stage already ran in this session. Open a new session and run /next." and stop. Then run `node .claude/pipeline/pipeline-status.mjs --json`. Unless `stage` is `build` and `state` is `due`, print the pause block and stop.
   Done when: `/build` is due.

2. **Main checkout.** Run `git branch --show-current` and `git status --porcelain`. Not on `main`: stop and say "The main checkout must stay on main: switch it back, then run /next." A change outside `specs/`: stop and list it. Never switch, stash or reset. Run `git pull --ff-only`, then commit a pending Plan approval **unchanged** as `chore(plan): record approval v<version> by @<handle>` and `git push origin main`.
   Done when: on `main`, the Plan approval committed and pushed, nothing uncommitted.

3. **Prune, sync, read.** Run, in order, each in the foreground:
   - `node .claude/pipeline/ticket-worktree.mjs --prune`: removes the worktrees of merged or closed PRs.
   - `node .claude/pipeline/pipeline-sync.mjs`: publishes the Plan as Issues. Exit 1 (refused) or 2 (GitHub failed): quote the message, print the pause block and stop.
   - `node .claude/pipeline/pipeline-status.mjs --json`, and take `max_tickets` and the `details` of kinds `rework`, `abandoned` and `ready` (each has `ticket`, and `pr` or `issue` when known; a `rework` entry has `reasons`; an entry whose blockers asked the person for something has `person_actions`, their Issue numbers). Skip `halted` Tickets; Tickets waiting on one keep waiting. While `main` is red, `pipeline-status` offers only the Ticket that fixes it.
   Done when: you hold the list of startable Tickets.

4. **Fill free slots** (`max_tickets` minus Tickets in flight), in this priority: (1) `rework`, (2) `abandoned` (adopt first, as [halts.md](halts.md) says), (3) `ready`, in wave order, then by T-NN. For each Ticket you start:
   1. Run `node .claude/pipeline/ticket-worktree.mjs T-NN`. It prints JSON with `path`, `branch` and `ports`. Exit 2: halt the Ticket as `env` with the message quoted, and take the next Ticket instead.
   2. Its Issue number is the `issue` in its `details` entry (the sync in step 3 published it).
   3. **A rework only:** run `node .claude/pipeline/ticket-mark.mjs rework T-NN --reasons "<its reasons, joined with ; >"`. It records that this rework is taken (so a person's send-back never counts twice), removes the `pipeline:rework` label, and turns a PR marked ready back into a draft, so other sessions see it as live while it is reworked. If it refuses, quote the reason and skip the Ticket.
   4. Start the agent with the Agent tool, `run_in_background: true`, `subagent_type` `scaffolder` for T-01 and `implementer` for every other Ticket. Never pass `model` or `effort`: the agent's own front matter sets them. The prompt is the **task message** below.
   The first time you start agents, print: "Keep this tab open until the final status block."
   Done when: every slot is filled, or nothing more can start.

5. **Follow each agent to its next step.** You are re-invoked as each background agent finishes. Read its final message for the **report block** (§ Report blocks below), then:
   - **Builder `done`** (scaffolder or implementer): start a `reviewer` with the Agent tool, in the background, whose prompt is only `Ticket: T-NN`, `PR: #N` and `Worktree: <path>`. It never sees the builder's summary. The reviewer takes the builder's slot.
   - **Builder `blocked`**: halt the Ticket with the kind from its `Blocked on:` line, written as [halts.md](halts.md) says. When the line says the WIP doesn't type-check, quote `git -C <worktree> status --short` in the comment. The slot frees.
   - **Reviewer `pass`**: run `node .claude/pipeline/ticket-mark.mjs ready T-NN`, the only way a PR is marked ready. The slot frees. If the builder's `done` report had a `Needs from you:` line, open the person-action Issue now, as [halts.md](halts.md) says. If it refuses: CI red or not reported, or a conflict with `main` → send the same builder back with `SendMessage`: "`ticket-mark ready` refused: <its reason>. Fix it (when main has moved, merge `origin/main` into your branch and fix), push, and report again.", and review again when it reports `done`. The reviewer status missing from the head (the PR moved since the review) → start a reviewer again. Any other refusal: leave the PR a draft and say so in your summary.
   - **Reviewer `changes`**: read the round from the review's marker, `gh pr view <PR> --json comments --jq '.comments[].body | select(startswith("<!-- pipeline-review: T-NN ")) | split("\n")[0]'` (the last line printed is this round). Round 1 or 2: resume the **same** builder with `SendMessage`, giving the review comment's link: "The reviewer asked for changes: <link>. Fix every blocking finding, push, and report again." Round 3: halt as `review-limit`. The slot stays with the Ticket until it is marked ready or halted.
   - **No valid report block** (the turn limit, an API error, a stall, or a message without the block): resume the agent **once** with `SendMessage`: "You hit your turn limit: commit and push your work, then report `done` or `blocked`" when it stopped at the turn limit, otherwise "Finish your work and give your report block". If the second final message has no valid block either, halt as `no-report`. The completion notice tells the cases apart: at the turn limit its summary says the agent "stopped at its N-turn limit (partial result…)"; after an API error its status is `failed` and its summary reads "Agent terminated early due to an API error: <message>".
   Done when: every agent you started has a final step taken: a reviewer started, the PR marked ready, or the Ticket halted.

6. **Refill.** Whenever a slot frees (a PR marked ready, or a Ticket halted), run `node .claude/pipeline/pipeline-status.mjs --json --mine <T-NN,…>`, listing every Ticket you have a live agent for, and start the next startable Ticket no one has claimed, as in step 4. Between agent reports, end your turn with one line naming the Tickets in flight; print nothing else.
   Done when: no agent of yours is live and nothing more can start.

7. **Pause.** Print the pause block, only now: every agent has reported and each follow-up step is taken.

## The task message

For a builder, every line that applies:

```
Ticket: T-NN
Issue: #N
Worktree: <absolute path from ticket-worktree>
Branch: <branch>
Ports: app <app>, Mock API <api>
Task: <one of the four below>
```

- **New:** `Build the Ticket from its Plan entry.`
- **Rework**, with the reasons `pipeline-status` gave: `Rework PR #N: <reasons>.` and where its findings are: the person's send-back (`ticket-mark comments T-NN`: the `/rework` comment's text, or with the label alone the person's PR comments, review bodies and line comments since the head commit); the `plan-sync` comment with the changed fields; the halt comment and every human comment after it (a restarted halt); or, for a conflict or red CI, `main has moved: merge origin/main into your branch and fix.` A rework Ticket gets a **fresh** builder on the same branch and worktree.
- **Adopted:** `Adopted PR #N: continue from the PR body, the commits and any uncommitted changes in the worktree. Commit the uncommitted changes first, on their own, as "wip: adopted uncommitted work from the stopped agent", and name that commit under Deviations & decisions.`

When the `details` entry has `person_actions`, add the line `Person actions: #N, #M` (the Issues where the person answered what this Ticket's blockers needed; read the answer there).

For a fix Ticket (its Plan entry has `Fixes: main at <sha7>`), the task is **New**, as for any other Ticket: its Done when is that `main`'s CI is green.

## Report blocks

A valid final message has this first line (after an optional `Skills:` line):

```
Ticket: T-NN · PR: #N · Result: done | blocked          (scaffolder, implementer)
Ticket: T-NN · PR: #N · Verdict: pass | changes         (reviewer)
```

A builder's next lines are `Implements: AC-…`; when blocked, `Blocked on: <kind>: <one line>`, the kind one of `spec`, `plan`, `conflict`, `ci`, `env`, `stuck`; and, only when done and the person must act outside the code, `Needs from you: <what, and when>`. A reviewer's next line is `Review: <link to this round's review comment>`.

pipeline-skill: build
