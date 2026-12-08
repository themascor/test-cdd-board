---
name: next
description: Runs whichever Pipeline Stage is due (/spec, /plan or /build), or says what the Pipeline waits for. Use only when the user runs /next.
---

# /next

`/next` is a switch: it reads the derived state and either runs the one due Stage in this session or prints where the Pipeline stands. It holds no state and no precondition logic of its own, so running it again is always safe, and resuming partway through needs nothing from an earlier run.

**The pause block** is how every Stage, and `/next`, ends its turn: run `node .claude/pipeline/pipeline-status.mjs` and print its whole output in a code block, as the last thing in your message. Its `Then:` line tells the human what to do next.

## Steps

1. **Fresh session.** Look back through this conversation for an earlier `/spec`, `/plan` or `/build`: one the human typed, or a Skill call to `spec`, `plan` or `build`. If you find one, reply "A Stage already ran in this session. Open a new session and run /next." and stop. Each Stage gets a fresh session so its context and cost are its own.
   Done when: no earlier Stage is in this conversation.

2. **Read the state.** Run `node .claude/pipeline/pipeline-status.mjs --json` and take two fields from its JSON: `state` and `stage`. Ignore every other field (except in step 4), and never parse the human block. If the command fails, quote its error and stop.
   Done when: you hold `state` (`due`, `gate`, `blocked` or `done`) and `stage`.

3. **Branch on `state` alone.**
   - `due`: call the Skill tool with `skill` set to the value of `stage` (`spec`, `plan` or `build`) and no arguments, even for `build`. That Stage now runs inline in this session: follow its skill to its own end, including its questions and permission prompts. It ends with the pause block; add nothing after it.
   - `blocked`: go to step 4.
   - `done`: run `node .claude/pipeline/ticket-worktree.mjs --prune`, so the last merged Tickets' worktrees and local branches don't outlive the run, then print the pause block. If the prune reports a worktree it kept (uncommitted changes), say so above the pause block.
   - `gate`: run no Stage. Print the pause block.
   Done when: the last thing in your message is the pause block, or the Stage you invoked has ended its turn.

4. **Early adoption (`blocked` only).** Look at `details` for entries of kind `possibly-live` (a draft PR that may still have a live agent behind it). Go on only when every open Ticket PR in `details` is such a draft (no `in-flight`, `in-review`, `rework`, `ready` or `halted` entry) and at least one has `quiet_minutes` of 2 or more. Otherwise print the pause block and stop.
   - Ask with `AskUserQuestion` whether another `/build` tab is still open, naming each draft (Ticket, PR number) and how long it has been quiet. Options: "No, no other /build tab is open" (recommended only when every draft has been quiet 10 minutes or more) and "Yes, a /build tab is still running".
   - On "no": for each draft quiet for 2 minutes or more, run `node .claude/pipeline/ticket-mark.mjs stopped T-NN`. Then run `pipeline-status --json` again; if `state` is `due` with `stage` `build`, call the Skill tool with `skill: build`, as in step 3. Otherwise print the pause block.
   - On "yes", or with no answer: print the pause block. The 30-minute rule stands: `/build` adopts a draft by itself once it has been quiet that long.
   Closing a `/build` tab stops its background agents, so the human's "no" is what makes adopting at once safe.
   Done when: the drafts are confirmed stopped and `/build` runs, or the pause block is printed.

Never start a Stage through an agent, a script or `claude -p`: the Stage runs in this session, the human crosses each Gate, and a new session starts the next Stage.

pipeline-skill: next
