---
# INFORMATIVE worked example for template-spec/SPEC.md §6.2. Not normative: where it differs, §6.2 governs.
# Copied unchanged from the "Plan document format" prototype, so it predates later decisions. Known differences:
#   - T-01's standard part predates the scaffold kit: its first line is now "copy the scaffold kit, following
#     SCAFFOLD.md" (R-PLAN-06), and the Mock API webServer uses `reuseExistingServer: false` (R-PAR-05).
#   - Changelog rows group T-NNs as `edited`, `dropped`, `added (follows T-NN)` (§6.2); the optional `Follows` key
#     isn't shown.
#   - Links into ../05-spec-format/ and ../../issues/ point at the planning folder and don't resolve here.
#   - The FORMAT CHOICE callouts and the reading guide are review notes from the prototype, not part of the format.
# T-01, T-04 and T-09 are written out in full; the other Tickets are sketched.
plan: underwriting-workbench
version: 2
status: in-review          # draft | in-review | approved | amended (same rules as the Spec)
spec_version: 0.4          # the Spec version this Plan was made from. Differs from the Spec's → Plan is stale.
approval:
  approved_by:             # human only; guarded by guard-approvals, same as the Spec
  approved_at:
  approved_version:        # must equal `version`
spec_gaps: 0               # count of G-* still `open`. /plan never sets status: in-review while > 0.
---

# Plan: Underwriting Workbench

> **Reading guide for the reviewer of this prototype.** Each `> 🔶 FORMAT CHOICE` callout marks a decision this ticket must settle. React to those; the Ticket content is filler made from the [draft Spec](../05-spec-format/PROTOTYPE-spec.md).

## 1. Summary

13 live Tickets in 5 waves (T-13 was dropped). T-01 scaffolds the app, the Mock API and CI. T-02 and T-03 lay down the shell and the shared building blocks every screen uses, so feature Tickets running in parallel never touch the same files. Hosting is T-12, README is T-14.

## 2. Architecture decisions

Decisions that bind **every** Ticket. Same shape as the Spec's `DEC-NN`: each records its origin (`asked` = a human answered it live during /plan, `agent` = one reasonable reading). The reviewer checks each PR against these as it does against `DEC` entries.

- **AD-01** (agent: Brief C asks to explain the choice; Signals is the Angular 22 default): UI state uses Signals in a per-feature store service provided at the feature route. No NgRx.
- **AD-02** (agent): folders are `core/` (http, auth, toasts), `shared/` (ui building blocks, pipes), `features/<dashboard|account>/`. Implements AC-ARCH-01 in T-01; every Ticket follows it.
- **AD-03** (agent: Brief F says "any lightweight lib or Canvas/SVG"; no dependency is simpler): charts are hand-written SVG components in `shared/ui/chart/`. No chart library.
- **AD-04** (asked, answered "A"): Angular Material is not used. Tables, dialogs and menus use `@angular/cdk` only (Brief E: no ready-made admin themes).
- **AD-05** (asked, answered "Render"): hosting is one Render web service that runs `ng build` output behind the Mock API's Node process, so `/api` keeps working when hosted. See T-12.
- **Cross-cutting ACs.** These apply to every Ticket that adds UI, not only the one that owns them: AC-A11Y-01 (keyboard + accessible names), AC-DATA-02 (errors go through the interceptor's toasts). The owner Ticket builds the mechanism; the others cite the AC in `Implements:` only where they add a test for it.

> 🔶 FORMAT CHOICE: architecture notes are numbered **decisions** (`AD-NN`) with an origin, not free prose, so the reviewer and PRs can cite them ("follows AD-03") and an amendment can strike one through like a `DEC`. `/plan` asks the human live (same `AskUserQuestion` rules as `/spec`) only for choices that are its own to make: items flagged for /plan (hosting), and choices with more than one reasonable answer (AD-04).

> 🔶 FORMAT CHOICE: an AC that many Tickets touch (A11Y, error handling) has one **owner** Ticket that builds the mechanism. The Plan lists it as cross-cutting, so every PR is held to it, but only PRs with a test for it cite it. That keeps `ac-trace` honest without forcing a test per Ticket.

### 2.1 Shared building blocks

Anything two feature Tickets would both need is owned by **one** Ticket and the others are blocked by it. Feature Tickets in the same wave never list the same area.

| Block | Path | Owner |
|---|---|---|
| Design tokens as CSS custom properties | `src/styles/tokens.css` | T-01 |
| Toast service + outlet | `core/toast/` | T-03 |
| Data table (sticky header, sort, active row, `track`) | `shared/ui/data-table/` | T-03 |
| Card, skeleton, empty state | `shared/ui/` | T-03 |
| SVG bar / donut chart | `shared/ui/chart/` | T-07 |

> 🔶 FORMAT CHOICE: overlap between parallel Tickets is the main source of merge conflicts, since there's no stacking ([Branch, worktree and PR conventions](../../issues/08-branch-worktree-pr-conventions.md)). The Plan names an owner for every shared block, and `pipeline-status` warns when two Tickets that can run at once list overlapping **Areas**.

## 3. Build order

Generated by /plan from the `Blocked by` fields below; `pipeline-status` re-derives it and fails the exit check if this section disagrees.

- **Wave 1:** T-01
- **Wave 2:** T-02, T-03, T-12
- **Wave 3:** T-04, T-05, T-06, T-07, T-08, T-09
- **Wave 4:** T-10, T-11
- **Wave 5:** T-14

> 🔶 FORMAT CHOICE: the dependency graph is a plain **waves list**, readable in any markdown preview, instead of a Mermaid diagram (which VS Code's built-in preview doesn't render). The `Blocked by` field of each entry is the only source; this list is a checked view of it.

## 4. Tickets

Each Ticket is one subsection. Its fields are the only source for its Issue body, its branch and its PR title.

> 🔶 FORMAT CHOICE: the **title** is written as the Conventional-Commits subject: imperative, lower case, at most 40 characters. Then everything else is mechanical:
> - Issue title: `T-04: show the work queue with tabs`
> - Branch: `ticket/T-04-show-the-work-queue-with-tabs`
> - PR title: `feat(dashboard): show the work queue with tabs (T-04)`, from the **Commit** field `feat(dashboard)`.

> 🔶 FORMAT CHOICE: fields are a fixed bold-key list, not a YAML block, so the entry reads well on GitHub and in the Issue, and a script can still parse it (`- **Key:** value`). **Seams** is the only optional field.

### T-01 · scaffold the app, mock api and ci

- **Commit:** `chore(scaffold)`
- **Blocked by:** none
- **Implements:** AC-ARCH-01, AC-CI-01, AC-TEST-02 (npm scripts)
- **Design Regions:** none (tokens only)
- **Areas:** whole repo root, `mock-api/`, `e2e/`, `.github/workflows/`, `src/styles/`
- **Standard scaffold** (copied from the `/plan` skill's T-01 skeleton, same for every project):
  - `ng new` through `angular-new-app`: Angular 22, standalone, zoneless, Vitest, strict, plus `noUncheckedIndexedAccess`.
  - angular-eslint `strictTypeChecked` + `stylisticTypeChecked`, template a11y rules, `--max-warnings 0`, `eslint-comments/require-description`. Prettier.
  - Husky + lint-staged: pre-commit lint, pre-push `tsc --noEmit`.
  - Playwright with `webServer` starting app and Mock API, `reuseExistingServer: !process.env.CI`, viewport 1920.
  - CI jobs `lint`, `test`, `build`, `e2e`, `ac-trace`, `pr-title`.
  - Folder skeleton per AD-02, an empty lazy route per feature, a "Not built" page.
  - `src/styles/tokens.css` from the Spec's token table, plus the e2e token-assertion helper `visual-check` uses.
- **This project adds:**
  - Mock API for the **whole** [Data Contract](../05-spec-format/PROTOTYPE-spec.md#6-data-contract-mock-api) (not copied here): `mock-api/seed.json` with a fixed seed covering every AC, `mock-api/server.mjs` (json-server 0.17.4), `proxy.conf.mjs`, scripts `start` and `start:api`.
- **Done when:**
  - `npm run lint`, `test`, `build`, `e2e` all pass locally and in CI, with one placeholder e2e loading `/dashboard`.
  - `GET /api/policies/check-unique?policyNo=PL-2025-0001` returns `200 {"unique": false}`.
  - The seed has more accounts than one page, and at least one row per status the Spec names.

> 🔶 FORMAT CHOICE: T-01 has a **fixed standard part**, copied in full from a skeleton in the `/plan` skill so the Issue and the reviewer see everything in one place, and a **project part** for what this Brief adds. The standard list never repeats a template rule as an AC. The Mock API is pointed at, not copied.

### T-02 · add the app shell and navigation

_Sketch:_ `feat(shell)` · Blocked by T-01 · Implements AC-DASH-01, AC-DASH-02, AC-ARCH-0x (guard) · Regions `D-DASH.header`, `D-DASH.nav` · Areas `core/layout/`, `core/auth/`, `app.routes.ts`

### T-03 · add shared ui and http error handling

_Sketch:_ `feat(core)` · Blocked by T-01 · Implements AC-DATA-02, AC-A11Y-01 (focus helpers) · Areas `core/http/`, `core/toast/`, `shared/ui/`

### T-04 · show the work queue with tabs

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-02, T-03
- **Implements:** AC-DASH-04, AC-DASH-05
- **Design Regions:** `D-DASH.work-queue`
- **Areas:** `features/dashboard/work-queue/`, `features/dashboard/dashboard.store.ts`
- **Seams:** `WorkQueueStore` (tab signal → filtered rows, counts as `computed`), and the component through Testing Library with `HttpTestingController`.
- **Done when:**
  - Tab counts come from one `/workQueue` request and are derived with `computed`, not refetched per tab.
  - Loading shows the shared skeleton, an empty tab shows the shared empty state.
- **Notes:** uses the shared data table from T-03; doesn't change it. A missing table feature is a send-back to T-03's owner pattern: raise it in Deviations, don't fork the table.

> 🔶 FORMAT CHOICE: **Done when** holds only what the ACs don't already say: how this Ticket must meet them (AD rules, data flow, shared blocks). The ACs' own text and Verify column stay in the Spec; the Ticket lists their IDs only.

### T-05 … T-08 · sketched

| ID | Title | Commit | Blocked by | Implements |
|---|---|---|---|---|
| T-05 | show dashboard side widgets | `feat(dashboard)` | T-02, T-03 | AC-DASH-06, -07, -08 |
| T-06 | filter and sort my accounts | `feat(dashboard)` | T-02, T-03 | AC-DASH-09, -10 |
| T-07 | show the account header and metrics | `feat(account)` | T-02, T-03 | AC-ACCT-01, -02, -03 |
| T-08 | show policies and account status | `feat(account)` | T-02, T-03 | AC-ACCT-04 … |

### T-09 · add and edit policies with validation

- **Commit:** `feat(policies)`
- **Blocked by:** T-03
- **Implements:** AC-FORM-01, AC-FORM-02, AC-FORM-03
- **Design Regions:** none (no form in the designs, see DEC-04)
- **Areas:** `features/account/policy-form/`, `features/account/data/policy.api.ts`
- **Done when:**
  - The uniqueness check debounces 300 ms and cancels with `switchMap`.
  - A failed save removes the optimistic row and shows the interceptor's toast (AD cross-cutting, AC-DATA-02).
- _(No **Seams** field: the implementer picks them and lists them in the PR's AC table.)_

### T-10 … T-13 · sketched

| ID | Title | Commit | Blocked by | Implements |
|---|---|---|---|---|
| T-10 | show winnability and communication | `feat(account)` | T-07 | AC-ACCT-0x, AC-CHART-01 |
| T-11 | show the bottom policies table | `feat(account)` | T-08, T-09 | AC-ACCT-0x |
| T-12 | deploy to render | `ci(deploy)` | T-01 | (Brief "Hosting", AD-05) |
| ~~T-13~~ | ~~write the readme~~ Dropped in v2: folded into each Ticket's Done when (README section per feature). | | | |
| T-14 | write the readme | `docs(readme)` | T-04 … T-12 | AC-DOC-01 |

> 🔶 FORMAT CHOICE: like ACs, Ticket IDs are **never renumbered or reused**. A dropped Ticket is struck through with a reason, and `/build`'s sync closes its Issue as "not planned". (T-13 → T-14 above is only here to show that.)

## 5. Spec gaps

Things `/plan` found that the **Spec** has to settle: behaviour, data or scope it leaves open. `/plan` never edits the Spec. An open gap makes `/spec` due again; `/spec` turns each into a `Q-NN` (or a `DEC` if one reading is obvious), amends the Spec, and the Pipeline goes Spec Gate → `/plan` as usual.

### G-01: Policy form has no design · `resolved` → Spec DEC-04 (v0.4)
AC-FORM-01 asks for an add/edit form but no Design Region shows one.

### G-02: Who can edit policies? · `resolved` → Spec DEC-05 (v0.4)
The guard (Brief A) has `underwriter` and `viewer`, but no AC says whether a viewer sees the form disabled or not at all.

> 🔶 FORMAT CHOICE: each Stage writes **only its own document**. A gap found while planning is recorded here as `G-NN` and handed back, so the Spec stays the one place that says *what* is built, and `pipeline-status` can see the gap (state stays derived). The alternative is `/plan` asking live and writing a Spec amendment itself, which is faster but means two Stages edit `spec.md`.

## 6. Changelog

| Version | Date | Spec | Change |
|---|---|---|---|
| 1 | 2026-12-08 | 0.3 | First draft by /plan. Raised G-01, G-02. |
| 2 | 2026-12-09 | 0.4 | Spec amended (DEC-04). Re-planned: T-09 Design Regions, dropped T-13, added T-14. |

After approval, any change bumps `version`, sets `status: amended` and clears the approval. The changelog row names every **T-NN** whose entry changed, so `/build`'s sync and the human both see what moved.

---

## Appendix A: the Issue `/build` publishes for T-04

The body is rendered from the entry, never edited by hand. The hidden marker carries the Plan version and a hash of the rendered body, so sync can tell whether it changed.

```markdown
<!-- plan-ticket: T-04 plan-version: 2 hash: 9f1c2e -->
> Generated from [specs/plan.md § T-04](../blob/main/specs/plan.md#t-04--show-the-work-queue-with-tabs) at Plan v2.
> The Plan is the source: edits here are overwritten on the next sync.

**Implements:** AC-DASH-04, AC-DASH-05 (see [Spec v0.4](../blob/main/specs/spec.md#51-dashboard-dash))
**Design Regions:** `D-DASH.work-queue`
**Areas:** `features/dashboard/work-queue/`, `features/dashboard/dashboard.store.ts`
**Seams:** `WorkQueueStore` …

### Done when
- Tab counts come from one `/workQueue` request …
- Loading shows the shared skeleton …

### Notes
Uses the shared data table from T-03 …
```

Issue title `T-04: show the work queue with tabs`, label `pipeline:ticket`, and GitHub's native "blocked by" links to the Issues of T-02 and T-03.

## Appendix B: the comment sync posts when a published Ticket changes

On the Issue, and on its PR too when one is open:

```markdown
<!-- plan-sync: T-09 plan-version: 2 -->
**Plan v1 → v2 changed this Ticket:** Design Regions (`D-ACCT.policies` → none, see DEC-04), Done when (+1 line).
Diff: [specs/plan.md v1…v2](../compare/abc123...def456)
```

> 🔶 FORMAT CHOICE: the Issue body is a **full render** of the entry (so a human browsing GitHub sees the whole Ticket), marked as generated. Sync overwrites the body when the hash differs and posts one comment naming the fields that changed, with a compare link. The implementer and reviewer still read the Plan entry, not the Issue.
