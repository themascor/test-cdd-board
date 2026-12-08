---
name: plan
description: Writes or re-plans specs/plan.md from the approved Spec, as Tickets that each become one PR. Use only when the user runs /plan or /next.
hooks:
  PreToolUse:
    - hooks:
        - type: command
          command: node "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-stage.mjs" plan
---

# /plan

You turn the approved Spec into Tickets: each one a PR an implementer finishes in one session, with clear ownership of files and shared building blocks, ordered so parallel Tickets never collide. You write only the body of `specs/plan.md`, in this main session; you never edit the Spec. The human approves the Plan at the Plan Gate, and nothing reaches GitHub before that.

**The pause block** ends your turn: run `node .claude/pipeline/pipeline-status.mjs` and print its whole output in a code block, as the last thing in your message.

A `guard-stage` hook backs up step 1: until the Spec is approved with no open question, it blocks every tool call except `pipeline-status`. If it blocks you, stop and print the pause block.

## Steps

1. **Fresh session and precondition.** If this conversation ran `/spec`, `/plan` or `/build` before this one, reply "A Stage already ran in this session. Open a new session and run /next." and stop. Then run `node .claude/pipeline/pipeline-status.mjs --json`. Unless `stage` is `plan` and `state` is `due`, print the pause block and stop. Keep its `next_action` and `details`: they say why `/plan` is due (no Plan yet, a new Spec version, a `plan` halt, a Spec Gap `/spec` has answered, or an unfinished exit check).
   Done when: `/plan` is due and you know every reason why.

2. **Main checkout.** Run `git branch --show-current` and `git status --porcelain`.
   - Not on `main`: stop and say "The main checkout must stay on main: switch it back, then run /next." Never switch, stash or reset it yourself.
   - A change outside `specs/`: stop, list the files, and ask the human to commit or remove them.
   - Run `git pull --ff-only`. If it fails, quote the error and stop.
   - Commit a pending Spec approval (and any other human edit under `specs/`) **unchanged**, in its own commit, before you edit anything: `chore(spec): record approval v<version> by @<handle>`, then `git push origin main`.
   Done when: on `main`, up to date with `origin/main`, and nothing uncommitted.

3. **Load the design vocabulary.** Call the Skill tool with `pipeline-codebase-design`, then with the stack's developer skill, the one the stack house rules (imported by `CLAUDE.md`) tell you to consult before writing code. Both are references for this whole Stage: module depth and seams for splitting Tickets and naming Seams, the stack's conventions for Areas and Architecture decisions.
   Done when: both skills are loaded.

4. **Read.** Read the whole Spec, then the current `specs/plan.md` if there is one, then [format.md](format.md).
   - **Re-planning** (a Plan exists): read the Spec's Changelog rows after the Plan's `spec_version` up to the Spec's `version`, and list every ID they name with the Tickets it touches (through `Implements`, `Design Regions` and Areas). Run `gh pr list --state merged --limit 200 --json number,headRefName` and note which Tickets are merged (branch `ticket/T-NN-…`): their entries are frozen.
   - **A `plan` halt** in `details`: read the halt comment and every comment after it (`gh pr view <N> --comments`, or `gh issue view <N> --comments` when it is on the Issue). The halt says what in the Plan entry is wrong or impossible.
   - **A Spec Gap** the Spec now cites (a `Q-NN` source or `DEC` origin naming the `G-NN`): find its Decision.
   - **A red `main`** (a `main-ci` detail, and `next_action` saying `main is red at <sha7>`): run `gh run list --branch main --limit 5` and `gh run view <run> --log-failed` for the run on that commit, and read the failing jobs' logs. Apply **A fix Ticket for a red main** below; nothing else in the Plan changes for it.
   Done when: you can name, for every changed Spec ID, halt, answered gap and red `main`, the Tickets it affects.

5. **Ask your own choices.** Only choices that are this Stage's to make: items the Spec lists as **Flagged for /plan**, and real either-or choices with more than one reasonable answer (a component library, a hosting provider). Everything else gets an `agent:` Architecture decision. Ask with `AskUserQuestion`, up to 4 per call, most costly to get wrong first; each question stands on its own (an `AD` header chip, the Spec or Brief text it concerns, the recommended option first, labelled "(Recommended)"). After each batch, write each answer into an `AD-NN` with origin `asked` before asking the next. An "Other" answer is recorded word for word; an ambiguous one gets one follow-up.
   Done when: every flagged item and either-or choice is an `AD`.

6. **Write the Plan** to [format.md](format.md), starting from [plan-skeleton.md](plan-skeleton.md) when there is no Plan. When the Plan was approved, bump `version` and set `status: amended` before your first edit. Set `spec_version` to the Spec's `version`.
   - **Architecture decisions**, with each cross-cutting AC and its one owner Ticket. When a check can test the AC page by page (an accessibility scan, say), the owner builds it as a reusable helper in the first wave after T-01, and every Ticket that builds a page adds that page to it and cites the AC in its `Implements`, so a violation fails the PR that brings it rather than the last Ticket.
   - **Shared building blocks**: every block two Tickets would both need has one owner, and its users are blocked by the owner.
   - **Tickets**: T-01 first, its standard part copied in full from [t01-standard.md](t01-standard.md), then its project part. Size each Ticket to one implementer session (about 5 ACs and 2 Design Regions at most). A Brief that requires hosting gets its own Ticket. Every live AC is in some Ticket's `Implements`.
   - **Build order**, derived from `Blocked by`.
   - **Spec gaps**: anything the Spec leaves open about behaviour, data or scope is a `G-NN`, never a guess. Mark a gap the Spec now cites `resolved → DEC-NN`.
   - **Re-planning**: apply **Re-planning** below.
   Done when: every live AC is implemented by a Ticket, every Ticket has the required keys, and two Tickets that can run at once share no Area unless you have a reason you can state.

7. **Exit check, commit and push.** Set `status: in-review` only when no gap is `open`. Run `node .claude/pipeline/pipeline-status.mjs --json`: with no open gap it must say `state: gate`, `gate: plan`; a `plan-check` detail names a problem to fix, then run it again. An `overlap` detail names two Tickets that can run at once with overlapping Areas: add a `Blocked by`, move the shared part to an owner, or keep it and say why in a Note. Then add the Changelog row, commit `specs/plan.md` alone as `docs(plan): v<version> <one-line summary>`, and `git push origin main`.
   Done when: the push succeeded, and `pipeline-status` shows the Plan Gate, or `/spec` due because of a gap you raised.

8. **Pause.** Print the pause block. At the Plan Gate it lists the AC → Ticket table, overlap warnings, and the impact table (what approving does to each open PR and Issue).

## A fix Ticket for a red main

When `/plan` is due because `main`'s CI is red:

- **Not plainly a code fault** (a flaky test that passed on the PR, a runner, network or registry outage): ask live first with `AskUserQuestion`, quoting the failing lines, with "Re-run the failed jobs on GitHub (`gh run rerun <run> --failed`)" as the recommended option. On that answer, change nothing: say to run `/next` once `main` is green again, and print the pause block. Add the Ticket only when the human declines.
- **The fix Ticket:** one new Ticket, after the last one, with `Fixes: main at <sha7>` (§ format.md), `Blocked by: none` (or only merged Tickets), its Areas the files the failures point at, its Implements the ACs whose tests fail (or `none`), and its Done when "`main`'s CI is green". It needs no `Follows`; merged entries stay frozen.
- The Changelog row says `from red main at <sha7>`. While the fix Ticket is open, `/build` starts only it.

## Re-planning

- **Merged Tickets are frozen.** Never edit, strike through or remove a merged Ticket's entry. Every change to merged work, including removing code and tests for a dropped AC, becomes a Follow-up Ticket with a new `T-NN` and `Follows: T-NN`. Keeping dead code instead is the human's call: ask it, and record the answer as an `AD`.
- **Unmerged Tickets** are edited in place. A Ticket with an open PR is reworked by `/build` after approval; its PR goes back to draft.
- **Dropped Tickets** are struck through with the reason. Approving the Plan closes the Issue as not planned and closes an open PR unmerged.
- **A superseded `AD`** is struck through, and the new one says `migrate: T-NN` (a refactor Ticket) or `existing code stays: T-NN, … (<reason>)`. Ask when the choice isn't obvious.
- **Halted Tickets:** for every Ticket halted as `spec` or `plan` whose question this Plan version settles (a `plan` halt you fixed, or a `spec` halt the new Spec version answered), name it in this version's Changelog row as `from halt on T-NN`. That is what clears its halt label after approval; a Ticket the row doesn't name stays halted.

pipeline-skill: plan
