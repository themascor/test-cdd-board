---
# INFORMATIVE worked example for template-spec/SPEC.md §6.1. Not normative: where it differs, §6.1 governs.
# Copied unchanged from the "Spec document format" prototype, so it predates later decisions. Known differences:
#   - Q-01 (typos) and Q-05 (translation) would be agent Decisions (R-SPEC-04); Q-04 (hosting) would appear only
#     under "Flagged for /plan", never as a Q-NN (R-SPEC-07).
#   - The Data contract uses v1's `_per_page`; v0 names (`_page`/`_limit`) are the default, and the non-CRUD
#     `check-unique` endpoint must state its response shape and status codes.
#   - DEC entries lack the origin form `(agent: <reason>)`; Changelog rows don't name every changed ID.
#   - The FORMAT CHOICE callouts and the reading guide are review notes from the prototype, not part of the format.
# Content is partial on purpose: Dashboard is fairly full, Account is sketched.
spec: underwriting-workbench
version: 0.3
status: draft            # draft | in-review | approved | amended
brief:
  - path: specs/🧪 Test Assignment Frontend.pdf
    sha256: <filled by /spec>
  - path: specs/DASHBOARD.svg
    sha256: <filled by /spec>
  - path: specs/ACCOUNT GENERAL.svg
    sha256: <filled by /spec>
approval:
  approved_by:           # human's GitHub handle. Only a human sets this (a hook blocks agent edits to this block).
  approved_at:           # ISO date
  approved_version:      # must equal `version` above, or the approval is stale
open_questions: 3        # count of Q-* still `open`. Approval is refused while > 0.
---

# Spec: Underwriting Workbench (Dashboard + Account)

> **Reading guide for the reviewer of this prototype.** Each `> 🔶 FORMAT CHOICE` callout marks a decision this ticket must settle. React to those; the content is filler.

## 1. Summary

An Angular single-page app with two screens, **Dashboard** and **Account**, built to match the Brief's designs, served from a mock API, with tests and CI. Audience: an underwriter (full access) and a viewer (read-only).

## 2. Scope

**In scope:** Dashboard screen, Account screen, mock API, unit + e2e tests, CI workflow, README.
**Out of scope:** real auth, real backend, other nav tabs (Brokers, Submissions, …: rendered as links to a "Not built" page), mobile layouts below tablet.
**Flagged for /plan:** public hosting (Brief requires it; the Pipeline treats it as its own ticket, see Q-04).

> 🔶 FORMAT CHOICE: scope is three plain lists. "Flagged for /plan" is how the Spec passes along Brief items the template itself won't do.

## 3. Design references

Designs are referred to by **region ID**, never by "the screenshot". Each region is a crop of a design file, given in design coordinates (1920 px wide), with a rendered tile that agents read.

| Region | File | Crop (x, y, w, h) | Tile | Notes |
|---|---|---|---|---|
| `D-DASH.header` | DASHBOARD.svg | 0, 0, 1920, 96 | `specs/.render/dash-header.png` | greeting + search + avatar |
| `D-DASH.nav` | DASHBOARD.svg | 137, 112, 1651, 48 | … | see Q-02 (five "Admin" tabs) |
| `D-DASH.work-queue` | DASHBOARD.svg | 137, 180, 1036, 551 | … | |
| `D-DASH.goals` | DASHBOARD.svg | 1189, 180, 286, 551 | … | |
| `D-DASH.quick-actions` | DASHBOARD.svg | 1491, 180, 286, 265 | … | "Risks Models" typo, see Q-01 |
| `D-DASH.market` | DASHBOARD.svg | 1494, 458, 286, 273 | … | |
| `D-DASH.accounts` | DASHBOARD.svg | 137, 772, 1656, 395 | … | "Meduim" typo, see Q-01 |
| `D-ACCT.header` | ACCOUNT GENERAL.svg | 134, 190, 1654, 170 | … | incl. Needs Attention panel |
| `D-ACCT.metrics` | ACCOUNT GENERAL.svg | 134, 390, 1654, 300 | … | |
| `D-ACCT.policies` | ACCOUNT GENERAL.svg | 122, 765, 1666, 225 | … | "Prorerty" typo |
| `D-ACCT.status` | ACCOUNT GENERAL.svg | 137, 1020, 1651, 215 | … | Account Status + Compliance |
| `D-ACCT.details` | ACCOUNT GENERAL.svg | 142, 1300, 1646, ~1100 | … | side nav + Winnability |
| `D-ACCT.communication` | ACCOUNT GENERAL.svg | tbd | … | |
| `D-ACCT.policies-table` | ACCOUNT GENERAL.svg | tbd | … | second "Policies" heading |

> 🔶 FORMAT CHOICE: region IDs are `D-<SCREEN>.<region>`. Crops are fixed numbers so a script can make tiles and a test can find the region's bounding box. Tiles live in a generated folder (`specs/.render/`), not in the Spec.

### 3.1 Design tokens (extracted from SVG source)

| Token | Value | Source |
|---|---|---|
| `color.page` | `#121622` | SVG background |
| `color.surface` | `#1E2233` | card `<rect>` fill |
| `color.border` | `#313B54` | card stroke |
| `color.primary` | `#3B82F6` | active tab, primary buttons |
| `radius.card` | 24 px | `rx="23.5"` + 1 px stroke |
| `layout.content-width` | 1656 px at 1920 viewport | x 137 → 1793 |
| `font.family` | **unknown** (glyphs are outlined) | see Q-03 |

> 🔶 FORMAT CHOICE: tokens are a table in the Spec, so the human approves them along with everything else. The alternative is a separate `tokens.json` that the Spec links to.

## 4. Domain terms (app)

- **Account**: a client company being underwritten (e.g. Maritime Logistics Corp).
- **Policy**: an insurance contract on an Account, with a line of business (**LOB**), premium and effective/expiry dates.
- **Work Queue item**: a task assigned to the user (Underwriter Referral, Loss Control Request, Email).
- **Winnability**: a score (0–100 %) and band (Medium / Strong / Very Strong) for how likely the account is to be won or renewed.

> 🔶 FORMAT CHOICE: the Spec has its own small glossary of app terms. This is separate from the template's GLOSSARY.md, which defines Pipeline terms.

## 5. Requirements and acceptance criteria

Each criterion has a **stable ID** `AC-<AREA>-<NN>`. IDs are never renumbered. A dropped criterion keeps its ID and is struck through with a reason. Each one carries:
- **Verify:** how it is checked: `unit`, `e2e`, `visual` (reviewer compares tile and screenshot), `token` (Playwright computed-style assertion), `lint`, `ci` or `review` (human/reviewer reads code).
- **Source:** the Brief section and/or design region it comes from.

Tests name the AC they cover: `it('AC-DASH-04: switching Work Queue tab filters rows', …)`. PRs list `Implements: AC-DASH-04, AC-DASH-05`.

> 🔶 FORMAT CHOICE: plain one-line "shall" statements, not Given/When/Then. One line keeps a 60-AC Spec scannable. G/W/T can be used for the few flows that need steps (see AC-FORM-03).

### 5.1 Dashboard (`DASH`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-DASH-01 | Route `/dashboard` is lazy-loaded and is the default route. | unit, review | Brief A |
| AC-DASH-02 | The nav bar shows the tabs from `D-DASH.nav` (after Q-02), with Dashboard active. | visual, e2e | Brief 1, `D-DASH.nav` |
| AC-DASH-03 | The header greets the current user by first name and shows their open-task count from the API. | unit | `D-DASH.header` |
| AC-DASH-04 | Work Queue has tabs "Assigned to me", "Pending Review", "Referrals", each with a live count; switching tab filters the table. | e2e | Brief 1, `D-DASH.work-queue` |
| AC-DASH-05 | Work Queue columns: Originator, Client/Line, Type, Status, Created, row menu. | visual | `D-DASH.work-queue` |
| AC-DASH-06 | Portfolio Goals shows four indicators (loss ratio, renewal retention, new business, annual GWP) with value, target and colour band from API data. | unit, visual | Brief 1, `D-DASH.goals` |
| AC-DASH-07 | Quick Actions shows four buttons. "New Submission" opens the add-policy form (AC-FORM-01). Others show a "Not built" toast. | e2e | `D-DASH.quick-actions` |
| AC-DASH-08 | Market Intelligence lists news items from `/news`, each with a severity dot. | unit | `D-DASH.market` |
| AC-DASH-09 | My Accounts table: search, filter, sort and pagination are reflected in query params and restored on reload. | e2e | Brief A, 1 |
| AC-DASH-10 | My Accounts status, loss ratio, appetite and winnability use the colour roles in `D-DASH.accounts`. | visual, token | `D-DASH.accounts` |
| ~~AC-DASH-11~~ | ~~"Group" button groups rows by line.~~ Dropped in v0.2: not in the Brief text, design only. See DEC-02. | | |

### 5.2 Account (`ACCT`), sketched

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-ACCT-01 | Route `/accounts/:id` is lazy-loaded; a resolver prefetches the account before render. | unit | Brief A |
| AC-ACCT-02 | Header shows name, address, account number, broker, underwriter, and a Needs Attention panel with up to three items. | visual | `D-ACCT.header` |
| AC-ACCT-03 | Performance Metrics shows four cards; Exposure Distribution percentages are computed client-side from policies. | unit | Brief F, `D-ACCT.metrics` |
| … | | | |

### 5.3 Engineering requirements

Grouped by area: `ARCH`, `DATA`, `STATE`, `FORM`, `A11Y`, `CHART`, `TEST`, `CI`. Same table shape. Examples:

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-ARCH-01 | Code is organised under `core/`, `shared/`, `features/`. | review | Brief A |
| AC-DATA-02 | An interceptor adds a mock `Authorization` header and maps API errors to toasts. | unit | Brief B |
| AC-DATA-03 | Account search uses `switchMap` (last request wins); account lookups are cached with `shareReplay`. | unit, review | Brief B |
| AC-FORM-02 | Policy number has an async uniqueness validator (debounced) against the mock endpoint. | unit | Brief D |
| AC-FORM-03 | **Given** a user adds a policy, **when** the save request fails, **then** the optimistic row is removed and an error toast shows. | e2e | Brief D |
| AC-A11Y-01 | Every interactive element is keyboard-reachable and has an accessible name. | e2e (axe), review | Brief E |
| AC-TEST-01 | At least 6 unit tests and 1 e2e happy path pass. | ci | Brief G |
| AC-CI-01 | A GitHub Actions workflow runs lint, test and build on every PR. | ci | Brief H |

> 🔶 FORMAT CHOICE: engineering rules from the Brief become ACs like any other, so they are traced and tested the same way. Rules the **template** already enforces for every project (strict TS, ESLint) are not repeated here.

## 6. Data contract (mock API)

| Resource | Endpoint | Query support | Used by |
|---|---|---|---|
| accounts | `GET /accounts` | `q`, `status`, `_sort`, `_page`, `_per_page` | AC-DASH-09 |
| accounts | `GET /accounts/:id` | | AC-ACCT-01 |
| policies | `GET/POST/PATCH /policies` | `accountId` | AC-ACCT-*, AC-FORM-* |
| policies | `GET /policies/check-unique?policyNo=` | | AC-FORM-02 (shape depends on the Mock API ticket) |
| workQueue | `GET /workQueue` | `tab` | AC-DASH-04 |
| news | `GET /news` | | AC-DASH-08 |
| goals | `GET /goals` | | AC-DASH-06 (not in Brief seed; added) |

Entity fields: Brief seed, plus fields the designs show (e.g. `account.winnability`, `account.triage`, `account.appetite`). Each added field is listed under DEC-03.

> 🔶 FORMAT CHOICE: the Spec fixes the API **contract** (resources, endpoints, fields). Which mock server serves it is a template convention, not a Spec decision.

## 7. Open questions

Each question has an ID, a status, options, the agent's recommendation and, once answered, the answer. **The Spec cannot be approved while any question is `open`.** A question can be `deferred` (with a default the build uses) to unblock approval.

### Q-01: Fix design typos? · `open`
The designs contain "Prorerty", "DESICION SUPPORT", "Meduim", "Risks Models" and the leaked entity `client&#39;s`.
- **A.** Build corrected text (Property, Decision Support, Medium, Risk Models, client's). *Recommended:* they're obvious typos.
- **B.** Build exactly as designed.
**Answer:**

### Q-02: Five identical "Admin" tabs on the dashboard nav · `open`
`D-DASH.nav` shows five "Admin" tabs and scroll arrows; `D-ACCT` shows one "Admin" and no arrows.
- **A.** One "Admin" tab, no scroll arrows (match the Account design). *Recommended.*
- **B.** Copy the dashboard design (overflow + arrows).
**Answer:**

### Q-03: Font family · `open`
The SVG glyphs are outlined, so the font can't be recovered. They look like Inter.
- **A.** Use Inter. *Recommended.*
- **B.** Ask the client.
**Answer:**

### Q-04: Hosting · `deferred` (default: /plan makes a separate ticket; provider chosen then)

### Q-05: Brief text partly in Russian · `resolved` → DEC-01

> 🔶 FORMAT CHOICE: questions live **inside the Spec**, so the human answers them in the same file they approve. The alternative is one GitHub Issue per question. That's better for discussion, but it splits state across two places.

## 8. Decisions

Settled answers, each tracing to the question or reason behind it. These bind the build.

- **DEC-01** (from Q-05): Russian fragments in the Brief are translated and treated as normative: "no hardcoded arrays in components", "derived state without manual recalculation", "error UX", "no ready-made admin themes", "chart data from API, aggregated on client", "Angular Testing Library welcome".
- **DEC-02**: "Group" button on My Accounts is rendered but disabled with a tooltip. It is in the design, not in the Brief text.
- **DEC-03**: Mock seed adds fields the designs show: `winnability`, `triage`, `appetite`, `lossRatio`, `ratedPremium`, `line`, `broker`, `renewalDate`.

## 9. Brief coverage

Every Brief bullet maps to at least one AC or an out-of-scope line, so nothing is dropped. `/spec` produces this; a script can check that no row is empty.

| Brief item | Covered by |
|---|---|
| 1 · Navigation bar (active tab Dashboard) | AC-DASH-02 |
| 1 · Work Queue with tabs + table | AC-DASH-04, AC-DASH-05 |
| 1 · My Accounts with filters, triage, statuses, colours | AC-DASH-09, AC-DASH-10 |
| A · Query params reflect filters/sort/pagination | AC-DASH-09 |
| B · Interceptor | AC-DATA-02 |
| Hosting (Required) | Scope → flagged for /plan, Q-04 |
| What to Submit · README sections | AC-CI-0x (tbd) |
| Optional Loom demo | Out of scope |
| … | … |

> 🔶 FORMAT CHOICE: this matrix is the Spec's self-check. It is also what the Acceptance Run can use to check the Spec automatically.

## 10. Changelog

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-07 | First draft by /spec |
| 0.2 | 2026-12-07 | Dropped AC-DASH-11 (DEC-02) after human feedback |
| 0.3 | 2026-12-07 | Added design tokens |

After approval, any change bumps `version`, sets `status: amended` and clears the approval, so the Spec Approval Gate runs again.
