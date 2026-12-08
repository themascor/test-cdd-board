# The Pipeline: a guide for the human

This repo takes a client's **Brief** (requirements, designs and notes) to a working app, one reviewed pull request at a time. Claude Code does the writing: a Spec from the Brief, a Plan of Tickets from the Spec, then one PR per Ticket. You approve the Spec, approve the Plan, and review and merge every PR. Nothing reaches `main` as code without your merge.

The repo starts with no app in it. The first Ticket, T-01, scaffolds the app from the kit in `.claude/stack/`.

## 1. Quick start

You need: macOS or Linux (on Windows, WSL), VS Code with the Claude Code extension, `git`, GitHub CLI `gh` 2.99 or later, Node in the range `init` names, and Google Chrome.

1. On GitHub, click **Use this template** to make your project's repo. Then clone it.
2. In the clone, run `./init`. It checks the tools above and your `gh` login, then sets up the GitHub repo: squash-only merging with the PR title as the commit on `main`, head branches deleted on merge, the `pipeline:ticket` and `pipeline:halted` labels, and a ruleset protecting `main`. It also sets two local git options. Every failing check is printed with the command that fixes it; run that command, then `./init` again. It is safe to re-run, and `./init --check` changes nothing.
   - If it says `gh auth setup-git` hasn't been run: run `gh auth setup-git` once. It lets `git push` use your `gh` login.
   - On a private repo without GitHub Pro, GitHub refuses the ruleset, and `init` warns and carries on. That is expected: the Pipeline checks CI and the reviewer itself before any PR is marked ready.
3. Drop the Brief into `specs/`, as it came: documents, PDFs, SVG designs, notes. Leave the files as they are; the Pipeline reads them and never edits them.
4. Open the folder in VS Code and open the Claude Code panel.
   - **When it asks whether you trust this folder, accept.** In an untrusted folder, the agents' own hooks (the path guard and the report check) and their Playwright browser don't run, and nothing tells you so.
   - If VS Code asks you to approve the MCP server from `.mcp.json`, approve it once.
   - Run `/skills` once, and check that it lists `next`, `spec`, `plan` and `build`.
5. Run `/next`. It runs whichever Stage is due, and ends by telling you what to do next.

From then on, the loop is always the same: do what the last status block says, open a **new session**, run `/next`.

## 2. How it works

**Stages and Gates.** The Pipeline has three Stages, each its own command, and three Approval Gates, each yours:

| Stage | What it does | Ends at |
|---|---|---|
| `/spec` | Reads the Brief and writes `specs/spec.md`: requirements with Acceptance Criteria (`AC-…`), Design Regions, the Data Contract, Decisions, and Open Questions it asks you in the panel | the **Spec Gate**: you approve the Spec |
| `/plan` | Breaks the approved Spec into Tickets in `specs/plan.md`, with Architecture Decisions and the order Tickets depend on | the **Plan Gate**: you approve the Plan |
| `/build` | Publishes each Ticket as a GitHub Issue, then builds Tickets in parallel, each in its own git worktree: a builder agent opens a draft PR and gets CI green, a reviewer agent checks it, and the PR is marked ready | the **PR Gate**: you review and merge each PR |

**`/next`** reads where the run stands and runs the Stage that is due, or tells you what the Pipeline waits for. It keeps no state of its own, so running it again is always safe. You can also type a Stage's command yourself; it checks for itself whether it is due.

**A fresh session per Stage.** Each Stage runs in a new session, so its context and cost are its own. A Stage refuses to start in a session where another one already ran. Open a new session (a new conversation in the panel) before each `/next`.

**Where the state lives.** Nowhere hidden: in `specs/spec.md` and `specs/plan.md` on `main`, and in the Issues, PRs, labels and comments on GitHub. `node .claude/pipeline/pipeline-status.mjs` derives the state from them, and every new session starts with it already loaded, so Claude knows where the run stands. Each status block has the same shape:

```
Stage: plan   State: gate
Next: review specs/plan.md and fill in its approval block (version 3)
Then: open a new session and run /next
```

**The quality checks on every Ticket:**

- **Hooks:** every edit is formatted. Commits are linted and formatted, and pushes type-checked, by git hooks in each worktree.
- **Test-first:** the builder writes a failing test, commits it, then makes it pass. Every test name cites the `AC-…` IDs it covers, and the `ac-trace` CI job fails a PR whose ACs have no citing test.
- **An independent reviewer:** a separate agent, with its own fresh context, on Opus, reviews the diff against the Spec and the Plan before the PR is marked ready. It never sees the builder's own summary.
- **A visual check:** each screen area the Ticket touches is screenshotted and compared with the Brief's design, side by side.

## 3. At the Spec and Plan Gates

**Answering Open Questions.** `/spec` asks its questions in the panel, a few at a time, with its recommendation first. Choose an option, write your own answer with **Other**, or choose **Defer** where it is offered (the build then uses the stated default). A question you dismiss stays open, and the Spec can't reach its Gate while any question is open.

You can also answer in the file: in `specs/spec.md`, under the question's `Q-NN` heading, fill in its **Answer:** line, then run `/next` in a new session. `/spec` turns each written answer into a Decision.

Questions from the Plan Stage (**Spec Gaps**, `G-NN` in the Plan) come back to you the same way: `/spec` asks them as new Open Questions.

**Checking the agent's own Decisions.** Where the Brief allows only one reasonable reading, `/spec` decides without asking and records the choice as a Decision marked `agent: <reason>`. At the Spec Gate, the status block lists these Decisions. Read each one, because approving the Spec accepts them all. To change one, don't approve. Add a short notes file to `specs/` saying what you want instead, then run `/next` in a new session. A new Brief file makes `/spec` due again, and it re-checks every Decision against it. The Plan's agent-made Architecture Decisions work the same way: `/spec` passes architecture notes on to `/plan` under **Flagged for /plan**.

**Approving.** Read the document, then fill in the three fields of the `approval` block in its front matter, and save. The status block at the Gate names the file and the values to write:

```yaml
approval:
  approved_by: your-github-handle
  approved_at: 2026-12-07
  approved_version: 0.3      # the document's `version`, exactly
```

That's all: you don't need to commit. The next Stage commits your approval unchanged before it starts. The block is yours alone; a hook stops agents from editing it.

**Save without formatting.** Change nothing in the file but those three fields. A formatter that rewrites the Markdown on save (a Prettier extension, say) changes the Plan's or the Spec's body, and then your approval no longer matches what was approved. The template's `.vscode/settings.json` turns off format-on-save for Markdown, and its `.prettierignore` keeps Prettier out of `specs/`; with another editor, use its "save without formatting".

An approval holds for one version. When a document changes after approval, its `version` goes up and the approval goes stale, so it needs approving again. A Plan also goes stale when the Spec it was made from changes. After an amended Spec is approved, `/plan` revises the Plan, and you approve that too.

## 4. At the PR Gate

A PR reaches you, marked ready for review, only when CI is green on its last commit and the reviewer agent passed it. Its body has seven sections:

1. **Ticket**
2. **Summary**
3. **Acceptance Criteria:** each AC with the tests that verify it
4. **Visual check:** each design next to the app's screenshot, with a verdict
5. **Deviations & decisions:** where the code departs from the Spec or Plan, and why
6. **Reviewer:** a link to the review that passed it
7. **How to try it**

**Reviewing.**

- Read the diff and sections 3 to 5.
- Look at the Visual check images.
- Open the reviewer's comments: one per round, with the blocking findings, nits and visual verdicts.
- The `test` CI job uploads a coverage report as an artifact.
- For a second opinion, run `/code-review <PR number> --comment` in a Claude Code session. It posts its findings as line comments on the PR.

**Telling the Pipeline's comments from yours.** Every comment the Pipeline writes starts with a bold line, `**Pipeline · <writer>**`: `reviewer` for the reviewer agent's rounds, `pipeline-sync` for Plan changes, `/build` for halts, adoptions and reworks. The Pipeline posts with your `gh` login, so GitHub shows your name on them; that line is how you tell them apart. Everything without it is yours.

**Sending a PR back.** GitHub doesn't let a PR's author submit **Request changes**, and every Ticket PR is opened with your login. Instead, comment on the PR with `/rework` followed by what to change, for example `/rework the empty state should say "No accounts yet"`. Line comments you add before or after it are read too. As a shortcut, add the `pipeline:rework` label: then the builder acts on every comment and review you wrote since its last push. Then run `/next`. The next `/build` turns the PR back into a draft, sends it to a fresh builder agent with your comments, and the reviewer agent checks it again before it comes back to you. Rework you ask for never uses up the agents' three review rounds. A plain comment without `/rework` or the label doesn't send the PR back.

**Asking about a PR.** Nothing in the Pipeline answers PR comments. To ask why the code does something, open a plain Claude Code session (not a Stage) and ask there, giving the PR number; then send the PR back if the answer calls for a change.

**Merging.** Squash merge, the only method `init` leaves on. The PR title becomes the commit on `main`. Merge **one PR at a time**, and after each merge wait for `main`'s CI to go green before merging the next: the status block says when it is still running. A PR that conflicts with `main` afterwards is brought up to date by its builder. If `main`'s CI goes red, the status block says so and `/next` runs `/plan`, which adds a Ticket that fixes it (or, for a flaky failure, suggests re-running the failed jobs on GitHub); until it is merged, no other Ticket starts.

**What stays yours.** You approve, answer, review and merge; the agents write the code and tests. Merge green, reviewed PRs, and send fixes back with `/rework`. When every Ticket is merged, the final status block runs a done check. It warns about any PR merged while one of its checks or the reviewer wasn't green, any commit pushed by hand to a Ticket branch, and any AC that needs a test but has no test citing it. Then it tells you what is left: check the app against the Brief.

**Rejecting a Ticket.** To drop a Ticket you don't want built, close its Issue as **not planned**. Tickets that wait on it go ahead without it. If a PR gets closed without merging, `pipeline-status` asks you to choose: reopen the PR, or reject the Ticket this way.

## 5. Halted Tickets and person-action Issues

When an agent can't finish a Ticket, `/build` **halts** it. It adds the `pipeline:halted` label (to the PR, or to the Issue when there is no PR) and posts one comment: what happened, what was tried, and what you can do. The status block lists every Halted Ticket with a link to that comment. A Halted Ticket stays put until you act. Other Tickets go on, apart from those that wait on it.

**Removing the label is the only way to restart a Halted Ticket.** On the next `/build`, a fresh builder picks it up. It reads the halt comment and every comment you added after it.

| Kind | What happened | What you do |
|---|---|---|
| `spec` | The Spec or its Decisions don't settle something the Ticket needs | Usually just run `/next`: `/spec` asks you the question, and the label clears itself once the Plan is approved again. When the answer changes no AC, Decision or Data Contract entry, you may instead answer in a PR comment and remove the label. |
| `plan` | The Plan entry is wrong or impossible | The same, through `/plan` |
| `conflict` | A merge from `main` the agent couldn't settle | Resolve it on the branch yourself and remove the label, or explain the resolution in a comment and remove the label |
| `ci` | CI red for a reason the agent couldn't fix | Fix what is outside the code (a runner, a secret), or comment what to change; then remove the label |
| `env` | A tool, install, port, lock, credential or MCP failure, or outside setup only you can provide | Do what the comment names, for example free a port, add a secret to `.env`, or create the service it names; then remove the label |
| `stuck` | A test still red after three distinct fixes | Comment a hint or the missing fact, then remove the label |
| `review-limit` | The reviewer asked for changes three times in a row | Comment how to settle each open finding, then remove the label |
| `no-report` | The agent stopped without its report (turn limit, API error) | Remove the label, and a fresh agent continues from the branch |

**Person-action Issues.** Some Tickets need you to act outside the code: create a hosting service, an account or a credential, and report back a URL or a value. The builder says so in its PR's How to try it section, and `/build` opens an Issue labelled `pipeline:person-action`, titled `T-NN: needs from you: …`. It says what to do, whether before or after merging the PR, and what to comment back. Do it, comment the result on the Issue, and close it. The status block lists every open one, Tickets that build on that Ticket wait until it is closed, and their builders read your answer there.

A secret the app needs (an API key, for instance) goes in `.env` in the main checkout. It is gitignored, and each Ticket worktree gets a copy. The repo itself holds no secrets: GitHub access is your `gh` login, and CI uses only GitHub's own token.

## 6. Guardrails, not a security boundary

The Pipeline's guards stop an agent's **accidents**:

- Hooks stop agents from editing an approval block, pushing code straight to `main`, writing outside their worktree (the system's temporary folder, where Claude Code keeps its scratchpad, is allowed), stopping processes by name (`pkill`, `killall`, `kill`, which would hit other Tickets' servers), or starting a Stage early.
- Permission rules deny merging, force-pushing and rebasing, and the MCP server's tools that start a dev server or run a build target (they would ignore a worktree's ports).
- Git hooks lint and type-check every commit.
- The ruleset protects `main` on GitHub, where GitHub allows one.

They aren't a security boundary. The agents act with **your** credentials: your `gh` login and your git access. They inherit any bypass you have, so a determined agent, or a mistaken instruction, could get past a guard. Keep an eye on the run as you would on a new colleague's.

Things worth knowing:

- **Trust:** the agents' path guard and report check run only in a trusted folder (Quick start, step 4). The hooks in `.claude/settings.json` run either way.
- **Permission prompts:** the builder and reviewer agents run in the background, so their permission prompts appear in the `/build` session's tab. Answer them there.
- **Permission mode:** when your session runs in `acceptEdits`, `auto` or `bypassPermissions` mode, the agents take that mode instead of their own. The reviewer still can't edit files: its edit tools are removed outright.

## 7. Cost

Each Stage runs in a fresh session, so a session's total is that Stage's cost.

- **With an API key**, read it in VS Code's **Account & usage** dialog, or with `/usage` in the CLI. The session's total includes the background agents' tokens (checked in Claude Code 2.1.325).
- **With a subscription**, `/usage` shows plan usage, not dollars: how much of the current session's and week's limits you have used. The agents' tokens count toward it, and its breakdown lists them under "Top subagents".

The builder agents drive the spend, and it grows with how many Tickets run at once (§9). The Pipeline shows cost but never caps it: there is no budget hook or cost line.

## 8. Models

Every session runs on `opus` at `high` effort (`.claude/settings.json`). `/spec` and `/plan` are judgment-heavy, so keep them on Opus. `/build` only dispatches; the agents it starts choose their own models:

| Agent | Model | Builds or checks |
|---|---|---|
| `scaffolder` | `opus` | T-01, the app's scaffold, which every other Ticket builds on |
| `implementer` | `sonnet` | every other Ticket, with CI and the reviewer behind it |
| `reviewer` | `opus` | every PR, never on a weaker model than what it reviews |

- **Changing an agent's model:** edit the `model:` line in its file in `.claude/agents/` (§11). The environment variable `CLAUDE_CODE_SUBAGENT_MODEL` can't override an agent's own field; `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` is the organisation-wide override.
- **Fable** is an optional upgrade for the reviewer, at twice Opus's price.
- **An organisation's model list** (`availableModels`) must allow the aliases the files name: `opus` and `sonnet`, plus `fable` if you use it. An agent whose model the list doesn't allow runs on the session's model instead, with no warning (seen in Claude Code 2.1.325). Without `sonnet`, for example, the implementer runs on Opus and costs more.
- **Skills** in this template set no model or effort. A skill's `effort` applies to the turns after it loads. A skill's `model` doesn't change the model the request runs on (seen in Claude Code 2.1.325), so the template doesn't rely on it.

## 9. Parallel work

`/build` runs up to `PIPELINE_MAX_TICKETS` Tickets at once (default **3**, set under `env` in `.claude/settings.json`). More Tickets mean a faster run, more spend, and more of this machine's CPU, memory and disk.

- **Permission mode for `/build`:** switch the session to **auto** permission mode before you run `/next` for `/build`. The agents run in the background, so every permission prompt they hit appears in this tab and stalls that agent until you answer it. The allow list in `.claude/settings.json` covers the commands they need, but Claude Code still asks before some compound commands whose parts it covers: it won't run git after a `cd` without asking, for one, so the agents run git as `git -C <worktree>`. Auto mode approves the cases nobody has found yet without stalling an agent.
- **Run one `/build` per machine.** Each Ticket has its own worktree in `.claude/worktrees/T-NN/`, with its own ports: the app on 4200 + NN and the Mock API on 3200 + NN (T-07: 4207 and 3207). The main checkout and CI keep the defaults, 4200 and 3001.
- **Keep the `/build` tab open** until it prints its final status block. The agents report back to that session, which then starts the reviewer, marks the PR ready, or halts the Ticket. The agents run inside that session's process, so when the session ends they stop at once, mid-step (seen in Claude Code 2.1.325). Closing the panel tab ends the session and stops its background agents (seen in the Acceptance Run: within a minute the closed session records that its agents didn't finish).
- **If a session ends mid-run,** run `/next` in a new one. A draft PR nobody has touched for 30 minutes counts as abandoned, and the new `/build` adopts it, continuing from its branch. When a draft has been quiet for 2 minutes or more, `/next` first asks you whether another `/build` tab is still open: answer **No** (you closed it), and `/build` adopts the drafts at once. Answer **Yes** while another tab still runs them: a draft touched recently might still be live there, so it is left alone.

## 10. Disk use

Each Ticket worktree has its own full `node_modules`: **377 MB** per worktree in the Acceptance Run (358 MB in the T-01 trial). The total follows how many PRs wait for you to merge them, not `PIPELINE_MAX_TICKETS`, because a worktree lives as long as its PR is open: the run peaked at **11 worktrees, 4.3 GB** (3 Tickets in flight and 8 ready PRs). Merging as PRs arrive keeps it down. A worktree is removed at the start of the next `/build` once its PR is merged or closed, and when `/next` finds the Pipeline done, unless it has uncommitted changes; then the status block lists it for you. Playwright's test browser is downloaded once (about 100 MB) and shared by every worktree.

## 11. Customising

**Edits the template expects:**

- **An agent's model:** the `model:` line in `.claude/agents/scaffolder.md`, `implementer.md` or `reviewer.md`, marked with a comment (§8).
- **How many Tickets run at once:** `PIPELINE_MAX_TICKETS` under `env` in `.claude/settings.json`. For this machine only, set it in `.claude/settings.local.json` instead (gitignored).
- **The stack:** everything stack-specific is in `.claude/stack/<stack>/` (the house rules, `stack.json` and the scaffold kit), or is a file marked `stack:`. A fork for another stack replaces those, as a project of its own.
- **Requiring a `Skills:` line in agent reports:** append `--skills <the agent's skills, comma-separated>` to the report-check command in an agent's `Stop` hook.

**Files to leave as they are:** everything else under `.claude/` (the Pipeline's scripts, hooks, skills and agents), `CLAUDE.md`, this file, `.mcp.json`, `init`, and `.github/pull_request_template.md`. The Pipeline's scripts and checks rely on their exact wording, so the project's Prettier and ESLint skip them. `.claude/pipeline/VERSION` names the template version.

**Self-tests.** The template checks itself with Node's test runner, from the repo root:

```bash
node --test '.claude/pipeline/test/*.test.mjs'
```

Keep the quotes: Node expands the pattern itself. No CI workflow runs these tests, because it would be copied into every project.
