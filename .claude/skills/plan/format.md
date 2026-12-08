# Plan format (`specs/plan.md`)

The rules `/plan` writes to. `pipeline-status` and `pipeline-sync` parse this file with fixed patterns, and each Ticket entry becomes its GitHub Issue, branch and PR title, so the shapes below are exact. [plan-skeleton.md](plan-skeleton.md) is the empty Plan.

## Front matter

```yaml
---
plan: <project-slug>
version: 1               # an integer, bumped on every edit after approval
status: draft            # draft | in-review | approved | amended
spec_version: 0.4        # the Spec `version` this Plan was made from
approval:                # the human's: never write or change these three lines
  approved_by:
  approved_at:
  approved_version:
spec_gaps: 0             # for humans; pipeline-status counts the G-NN headings
---
```

## Versions and status

- The Plan is approved when `approval.approved_version` equals `version` **and** `spec_version` equals the Spec's `version`. A Spec amendment makes the Plan stale until `/plan` re-plans and the human approves again.
- **Before approval**, edit freely and keep `version`.
- **After approval**, your first edit in a session bumps `version` by one and sets `status: amended`.
- Set `spec_version` to the Spec's current `version` whenever you plan from it.
- `status: in-review` is set only by the exit step, and only when no `G-NN` is open.
- The Plan records **no build progress**: Ticket status lives only on GitHub.

## Sections, in order

`## 1. Summary` · `## 2. Architecture decisions` (with `### 2.1 Shared building blocks`) · `## 3. Build order` · `## 4. Tickets` · `## 5. Spec gaps` · `## 6. Changelog`. Keep these headings word for word.

### 1. Summary
How many live Tickets in how many waves, what T-01 and the shared-block owners lay down, and where hosting and the README Ticket sit.

### 2. Architecture decisions
- One bullet each: `- **AD-NN** (<origin>): <decision>`, origin `asked` (the human answered it live) or `agent: <one-line reason>`. Every Ticket follows every current `AD`, and the reviewer holds each PR to them.
- **Superseded:** strike the old one through and add a new `AD` that says how existing code is handled: `migrate: T-NN` (a refactor Ticket) or `existing code stays: T-NN, … (<reason>)`. Code under `existing code stays` is held to nothing; new PRs follow the current `AD`s only.
- **Cross-cutting ACs:** one bullet, `- **Cross-cutting ACs:** AC-A11Y-01 (owner T-03), AC-DATA-02 (owner T-03)`. A cross-cutting AC is one every UI Ticket touches (accessibility, error handling). Its owner Ticket builds the mechanism; the reviewer holds every PR to it, but only a PR that adds a test for it cites it in `Implements:`.

### 2.1 Shared building blocks
A table `| Block | Path | Owner |`. Every building block two Tickets would both need (tokens, toasts, a data table, charts, the HTTP error handling) has **one owner Ticket**, and every Ticket that uses it lists the owner in its `Blocked by`. There are no stacked branches: this is how parallel Tickets avoid touching the same files.

### 3. Build order
One line per wave, `- **Wave 1:** T-01`, `- **Wave 2:** T-02, T-03`, …, Tickets in number order. A Ticket's wave is 1 when it has no blockers, otherwise one more than its latest blocker's. Every live Ticket is listed (merged ones too); dropped ones aren't. `pipeline-status` re-derives the waves from `Blocked by` and fails the exit check when this list differs. Plain markdown, no Mermaid.

### 4. Tickets
One subsection per Ticket:

```markdown
### T-04 · show the work queue with tabs

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-02, T-03
- **Implements:** AC-DASH-04, AC-DASH-05
- **Design Regions:** `D-DASH.work-queue`
- **Areas:** `src/app/features/dashboard/work-queue/`, `src/app/features/dashboard/dashboard.store.ts`
- **Seams:** the store (tab signal → filtered rows), and the component with the HTTP test controller.
- **Done when:**
  - Tab counts come from one request and are derived, not refetched per tab.
  - Loading shows the shared skeleton; an empty tab shows the shared empty state.
- **Notes:** uses the shared data table from T-03 and doesn't change it.
```

- **Heading:** `### T-NN · <title>`. The title is the Conventional-Commits subject: imperative, lower case, at most 40 characters. It gives the Issue title `T-NN: <title>`, the branch `ticket/T-NN-<slug>` and the PR title `<Commit>: <title> (T-NN)`. IDs are never renumbered or reused.
- **Keys**, each a line `- **Key:** value`, in this order (a value over several lines continues as sub-bullets indented two spaces):

  | Key | Required | Value |
  |---|---|---|
  | Commit | yes | `type(scope)`, a Conventional-Commits type and scope |
  | Blocked by | yes | T-NN IDs, or `none` (T-01 only) |
  | Implements | yes | AC IDs only |
  | Design Regions | yes | `D-…` IDs, or `none` |
  | Areas | yes | the paths it owns, in backticks |
  | Seams | no | the test seams `pipeline-tdd` uses; left out, the implementer picks them |
  | Done when | yes | only what the ACs don't say: how they must be met (AD rules, data flow, shared blocks) |
  | Notes | no | free text |
  | Follows | no | the merged T-NN this Follow-up Ticket amends |
  | Fixes | no | `main at <sha7>`: the red `main` this fix Ticket repairs; its Done when is "`main`'s CI is green" |

- **T-01** is the scaffold: `Commit:` `chore(scaffold)`, `Blocked by:` `none`, and every other Ticket is blocked by T-01, directly or through its blockers. After its Areas key come two more keys:
  - `- **Standard scaffold:** …`: the lines of [t01-standard.md](t01-standard.md) below its comment, copied in full and unchanged.
  - `- **This project adds:**` with sub-bullets for this project's part. When the Spec has a Data contract: the Mock API for the **whole** contract, pointing at the Spec's Data contract section by name, with no endpoint list copied (`mock-api/seed.json` with a fixed seed, and every non-CRUD endpoint in `mock-api/server.mjs`'s marked block). Then anything else T-01 owns, such as an architecture AC's layout.
  T-01's `Done when` lists only the project-specific checks (an endpoint's response, seed coverage); the standard checks are in step 7 of the standard part.
- **Sizing** (a soft rule, not checked): one implementer session, about 5 ACs and 2 Design Regions at most; split beyond that.
- **A fix Ticket** (`Fixes: main at <sha7>`) is added when `main`'s CI is red: blocked by no unmerged Ticket, its Areas the files the failing jobs point at, no `Follows`. While it is open, `/build` starts no other Ticket.
- **Hosting:** a Brief that requires hosting gets a Ticket of its own, with an `AD` deciding how the hosted build reaches the Mock API (a Node process a static host can't run).
- **Dropped:** strike the heading through and give the reason: `### ~~T-13 · add the export button~~ dropped: AC-DASH-11 dropped in Spec v0.5`. Leave its key lines as they were.

### Frozen entries and Follow-up Tickets

A **merged** Ticket's entry is frozen: never edit, strike through or remove it, not even a typo, because its entry hash is recorded on its closed Issue and the exit check compares them. Its Issue is never reopened. Every change to merged work is a **Follow-up Ticket**: a new `T-NN` with `- **Follows:** T-NN`, its own `Implements`, and its own `Blocked by` (the merged Ticket counts as satisfied). That includes removing merged code and tests for a dropped AC. Keeping dead code instead is the human's call at the Plan Gate, recorded as an `AD`.

### 5. Spec gaps
One heading per gap, `### G-NN: <title> · ` then its status in backticks:

```markdown
### G-02: Sort order of the accounts table · `open`

The Spec's AC-DASH-09 says "sortable" but not the default order or which columns.
```

Status is `open` or `resolved → DEC-NN`. A gap is something the Spec leaves open about behaviour, data or scope; `/spec` settles it with a Question or a Decision that cites the gap, and `/plan` then marks it `resolved → DEC-NN`. `status: in-review` waits until no gap is open.

### 6. Changelog
A table `| Version | Date | Spec | Change |`, one row per Plan version:
- **Spec:** the Spec version move (`0.3 → 0.4`), or the current version for the first row.
- **Change:** the Spec IDs that caused it (from the Spec's Changelog rows), then every Ticket touched, grouped: `edited: T-04, T-05; dropped: T-13; added: T-15 (follows T-04), T-16`.
- A version that settles a `spec` or `plan` halt says `from halt on T-NN` for each such Ticket. `pipeline-sync` reads the current version's row to clear those Tickets' halt labels, so a halted Ticket the row doesn't name stays halted.
- A version that adds a fix Ticket says `from red main at <sha7>`.
- No PR states, no build progress.
