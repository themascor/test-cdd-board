# Halts, adoption and person actions

Every halt goes through one command, which adds the `pipeline:halted` label and one marker comment together, on the PR (or on the Issue when there is no PR):

```bash
node .claude/pipeline/ticket-mark.mjs halt T-NN --kind <kind> --body-file - <<'EOF'
<the comment body below>
EOF
```

`ticket-mark` writes the marker line itself; you write the body. A halt is the human's signal to act. Removing the label is the only way a Halted Ticket restarts: on the next `/build` it comes back as rework, and a fresh implementer reads the halt comment and every human comment after it.

## The comment body

Every halt comment has the same three parts, in plain words for a human who hasn't followed the run:

```markdown
**Halted: <kind>.** <one line: what stopped the Ticket>

**What happened:** <the facts: the agent's Blocked on line, the error quoted in a code block, the failing check>

**What was tried:** <what the agent or /build already did: its fixes, retries, the resume>

**What you can do:** <the paths below for this kind, each a concrete action, ending with "then remove the `pipeline:halted` label">
```

## Kinds

| Kind | Raised by | Meaning |
|---|---|---|
| `spec` | an agent | the Spec or its Decisions don't settle something the Ticket needs |
| `plan` | an agent | the Plan entry is wrong or impossible (Areas, blockers, an AD the code can't follow) |
| `conflict` | an agent | a merge from `origin/main` it couldn't settle |
| `ci` | an agent | CI red for reasons it couldn't fix |
| `env` | an agent, or `/build` when `ticket-worktree` exits 2 | a tool, install, permission, port, lock, credential or MCP failure; or outside setup the person must provide (a service, an account, a credential), named exactly |
| `stuck` | an agent | a test it couldn't make green after its three-fix procedure |
| `review-limit` | `/build` | the reviewer's third `changes` verdict in one cycle |
| `no-report` | `/build` | no valid report block, even after one resume |

### `spec` and `plan`

State the question as a would-be Open Question: quote the Brief or Spec text it concerns (and the Design Region), list the options with your recommendation first, and say what the agent would build under each. Then offer two paths:

- **Through the Spec** (the default; for `plan`, **through the Plan**): run `/next` in a new session. `/spec` asks this as a question and amends the Spec (for `plan`, `/plan` fixes the entry); after the Plan is approved again, the sync clears this label and `/build` restarts the Ticket. Nothing else to do here.
- **Fast path**, only when the answer changes no AC, no Decision and no Data contract entry: answer in a comment on this PR, then remove the `pipeline:halted` label. The implementer records your answer as a Deviation in the PR body.

### `conflict`

Name the conflicting files and the merged Ticket that caused them (from the agent's report). Two paths, each ending with removing the label:

- resolve the conflict on the branch yourself, commit and push, then remove the label; or
- explain in a comment how the conflict should be resolved, then remove the label, and a fresh implementer merges `origin/main` again with your explanation.

There is no automatic restart from a fresh `main`.

### `ci`

Name each red job and quote its failing lines (`gh pr checks <PR>`, `gh run view <run> --log-failed`). Say whether the agent already re-ran a job once. Paths: fix what is outside the code (a runner, a secret, a service) and remove the label; or comment what the agent should change, then remove the label.

### `env`

Quote the error exactly. Name what the human must provide:

- **A credential:** the variable's name and where it goes: the gitignored `.env` in the main checkout, which `ticket-worktree` copies into each worktree.
- **Outside setup** (a hosting service, an account, an API key the agent found missing): exactly what to create, where, with which settings, and what to report back (a URL or a value) and where: a comment on this PR, or the `.env` variable to set.
- **A busy port:** the process holding it (the message names it); stop it.
- **`npm ci` failed twice:** the log tail; often a network or registry problem.
- **`git fetch` failed:** check the network and `gh auth status`.
- **Several branches match `ticket/T-NN-`:** delete the stale ones (`git branch -D`, `git push origin --delete`).
- **A git lock still there after one retry:** the `.lock` path; make sure no git command runs, then delete it.

Then remove the label.

### `stuck`

Quote the agent's report of the failing test, its hypotheses and the up to three fixes it tried (one commit each, on the branch). Paths: comment a hint or the missing fact, then remove the label; or, when the test reveals the Spec is wrong, treat it as a `spec` question through `/next`.

### `review-limit`

Link the three review comments, in order, and list the blocking findings still open after the third. Paths: comment how to settle each finding (or which finding the reviewer should drop, and why), then remove the label. The next cycle starts with a fresh implementer, and rounds count again from this halt. (A send-back the person makes with `/rework` or the `pipeline:rework` label also starts the count again; it never spends the agents' rounds.)

### `no-report`

Quote the agent's last output and any error named (turn limit, API error, stall). An API error is named in the completion notice's summary, "Agent terminated early due to an API error: …", with its error type and HTTP status: quote that line. At the turn limit, the notice says the agent stopped at its N-turn limit. Then the worktree's state, from the main session:

```bash
git -C <worktree> status --short
git -C <worktree> log --oneline @{upstream}..HEAD
gh pr checks <PR>
```

Say what is uncommitted, what is unpushed, and what CI shows. Paths: remove the label, and a fresh implementer continues from the branch and worktree; or finish nothing by hand, but say in a comment what the agent should do differently.

## `ticket-worktree` exit 2

`ticket-worktree T-NN` prints JSON; exit 2 is an `env` failure for that Ticket (a busy port naming its process, `npm ci` failing twice, `git fetch` failing, several branches matching the prefix). Halt the Ticket as `env` with the message quoted, take no agent for it, and go on with the next Ticket. Exit 1 is a refusal (an unknown or dropped Ticket): say so and skip the Ticket.

## Adoption

A draft Ticket PR is **abandoned** when this `/build` didn't start it and it has been quiet for 30 minutes: no push to its branch, no PR comment (a `pipeline-stopped` comment doesn't count), and no file change in its worktree if one exists on this machine. It is abandoned after only 2 quiet minutes when it has a `pipeline-stopped` comment newer than its last sign of life: the human told `/next` that no other `/build` tab is open (`ticket-mark stopped`). `pipeline-status` lists it as `abandoned`; otherwise it is `possibly-live`, and you leave it alone, because another session may still be running it.

To adopt one: run `node .claude/pipeline/ticket-mark.mjs adopt T-NN`. It re-checks the quiet time and refuses when the PR moved, which means another session is alive: skip the Ticket. On success it posts a `pipeline-adopt` comment, which resets the quiet timer, so two sessions can't both adopt it. Then run `ticket-worktree T-NN` (it recreates a missing worktree on the same branch) and start a fresh implementer (the scaffolder for T-01) with the **Adopted** task: it continues from the PR body, the commits and any uncommitted changes, and commits the uncommitted changes it inherits first, on their own, as `wip: adopted uncommitted work from the stopped agent`. There is no lock file: the open PR and the adopt comment are the claim.

## Person actions

When a builder's `done` report has a `Needs from you:` line, the person must do something outside the code: create a hosting service, an account or a credential, and report back a URL or a value. After `ticket-mark ready` succeeds for that PR, write the Issue body to `specs/.render/person-action-T-NN.md` (gitignored) and run:

```bash
node .claude/pipeline/ticket-mark.mjs person-action T-NN --body-file specs/.render/person-action-T-NN.md
```

It opens one `pipeline:person-action` Issue titled `T-NN: needs from you: <first line>`, and refuses a second open one for the same Ticket. Write the body for a person who hasn't followed the run:

```markdown
<one line: what to do, as an instruction>

**Why:** <what in PR #N needs it, quoting the PR's How to try it section>

**Steps:** <exactly what to create, where, and with which settings>

**When:** before merging PR #N | after merging PR #N

**Then:** comment <the URL or value> on this Issue and close it.
```

The Tickets blocked by T-NN wait until the Issue is closed, and their task messages name it (`Person actions: #N`), so their builders read the answer there.
