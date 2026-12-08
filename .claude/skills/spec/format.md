# Spec format (`specs/spec.md`)

The rules `/spec` writes to. `pipeline-status` parses this file with fixed patterns, so the shapes below are exact: a heading or table written another way is invisible to it. [spec-skeleton.md](spec-skeleton.md) is the empty Spec.

## Front matter

```yaml
---
spec: <project-slug>
version: 0.1             # bumped on every edit after approval
status: draft            # draft | in-review | approved | amended
brief:                   # every Brief file with its sha256, exactly as `pipeline-status --brief` prints them
  - path: specs/<file>
    sha256: <hex>
approval:                # the human's: never write or change these three lines
  approved_by:
  approved_at:
  approved_version:
open_questions: 0        # for humans; pipeline-status counts the Q-NN headings instead
---
```

## Versions and status

- The Spec is approved when the human's `approval.approved_version` equals `version` and no question is open. You never write the approval block.
- **Before approval**, edit freely and keep `version` as it is.
- **After approval**, your first edit in a session bumps `version` by one in its last part (`0.1` → `0.2`, `0.9` → `0.10`) and sets `status: amended`. That makes the approval stale on purpose: the human approves the new version.
- `status: in-review` is set only by the exit step, and only when no question is `open`. While any is open, the status stays `draft` (or `amended`).

## Sections, in order

`## 1. Summary` · `## 2. Scope` · `## 3. Design references` (with `### 3.1 Design tokens`) · `## 4. Domain terms` · `## 5. Requirements and acceptance criteria` · `## 6. Data contract` · `## 7. Open questions` · `## 8. Decisions` · `## 9. Brief coverage` · `## 10. Changelog`. Keep these headings word for word; subsections (`### 5.1 Dashboard (DASH)`) are free.

### 1. Summary
Two to four sentences: what the app is, its screens, its audience.

### 2. Scope
Three lists: **In scope**, **Out of scope** (each with its reason), and **Flagged for /plan**: Brief items that belong to a later Stage (hosting, a component library, architecture). Flagged items are never Open Questions.

### 3. Design references
A table `| Region | File | Crop (x, y, w, h) | Tile | Notes |`, one row per Design Region:
- **Region** ID `D-<SCREEN>.<region>`: upper-case screen, lower-case kebab region (`D-DASH.work-queue`). IDs are never renumbered or reused.
- **File** is the design's file name in `specs/`.
- **Crop** is four plain numbers in design coordinates (the SVG's user units, 1920 wide). A crop that isn't four numbers gets no tile, and the reviewer can't judge that region.
- **Tile** is the path `render-tiles.mjs` prints: `specs/.render/<D-ID>.png` (`-1`, `-2` … when taller than 1,930 px). Tiles are generated and gitignored.
- A change to a region (its crop or meaning) is named in the Changelog row.

### 3.1 Design tokens
A table `| Token | Value | Source |`, values copied from `extract-tokens.mjs` output: colours (`color.page`, `color.surface`, `color.border`, `color.primary` …), radii (`radius.card` …) and layout widths (`layout.content-width` …). Name tokens by role, dot-separated, lower case; T-01 turns each into a CSS custom property (`color.surface` → `--color-surface`). **Source** names the SVG element it came from. A value that can't be recovered (such as a font family from outlined glyphs) says **unknown** and cites its `Q-NN` or `DEC-NN`.

### 4. Domain terms
The app's own glossary: each vague or overloaded Brief term sharpened into one bullet, `- **Term**: meaning (example)`. Tests and code use these words. This isn't the Pipeline glossary.

### 5. Requirements and acceptance criteria
One table per area, every row `| ID | Criterion | Verify | Source |`:
- **ID** `AC-<AREA>-<NN>`, area upper case (`DASH`, `ACCT`, `ARCH`, `DATA`, `STATE`, `FORM`, `A11Y`, `CHART`, `TEST`, `CI` …). Never renumbered or reused.
- **Criterion**: one line, a testable "shall" statement. Given/When/Then only for a multi-step flow.
- **Verify**: one or more of `unit`, `e2e`, `visual` (the reviewer compares tile and screenshot), `token` (a Playwright computed-style assertion), `lint`, `ci`, `review`, comma-separated. A short note may follow a kind (`e2e (axe)`).
- **Source**: the Brief section and/or the Design Region.
- **Engineering rules** from the Brief (architecture, data flow, state, forms, accessibility, charts, tests, CI) are ACs too, in their own areas, traced and tested like features. Rules the template enforces for every project (strict TypeScript, lint with zero warnings, the CI jobs, test-first commits) are never repeated as ACs.
- **Retiring:** a dropped AC keeps its row, with the ID struck through and the reason: `| ~~AC-DASH-07~~ | ~~criterion~~ dropped: <reason> | … |`. An AC whose **meaning** changes is never edited in place: strike its ID and criterion through, end the Criterion cell with `superseded by AC-DASH-12` (`| ~~AC-DASH-04~~ | ~~criterion~~ superseded by AC-DASH-12 | … |`), and add the new row. Both forms need the ID struck through: that is how `pipeline-status` and `ac-trace` see the AC as retired. Only typo-level wording fixes stay in place, marked `wording` in the Changelog.

### 6. Data contract
A table `| Resource | Endpoint | Query support | Used by |`:
- Paths without the `/api` prefix (`GET /policies`).
- Query parameters in json-server v0 names: `_page`/`_limit` (with `Link` and `X-Total-Count`), `_sort`/`_order`, `_like`, `_gte`/`_lte`/`_ne`, `q`.
- Every **non-CRUD endpoint** states its response shape and status codes: `GET /policies/check-unique?policyNo= → 200 { "unique": boolean }`.
- Fields the Spec adds to the Brief's seed data are listed under a Decision.
- The Data contract is what the Mock API serves, exactly; it never bends to a tool's limits.

### 7. Open questions
One heading per question, the status in backticks after `·`:

```markdown
### Q-03: Font family · `open`

> "Use the brand font" (Brief §2). Glyphs in D-DASH.header are outlined, so the family can't be read.

- **A. (Recommended)** Inter, which matches the glyph shapes.
- **B.** The system UI font.
- **Defer:** build with Inter.

Source: halt on T-04 (PR #12, https://github.com/o/r/pull/12#issuecomment-123)
**Answer:**
```

- Status is one of `open`, `deferred`, `resolved`. A `deferred` heading names its default after the status (`` · `deferred` (default: Inter) ``); a `resolved` one points at its Decision (`` · `resolved` → DEC-07 ``).
- The `Source:` line is plain text at the start of a line, present only for a question from a Spec Gap (`Source: G-02 (Plan v3)`) or a halt (`Source: halt on T-04 (PR #12, <halt comment URL>)`, or `Issue #N` when the halt is on the Issue). `pipeline-status` matches the gap ID, and the halt comment's URL, to know the gap or halt is being handled: a second halt on the same Ticket has its own URL, so it needs its own question.
- The `**Answer:**` line stays on its own line; the human may fill it in the file.

### 8. Decisions
One bullet each: `- **DEC-NN** (<origin>): <decision>`. Origin is one of `from Q-NN (answered)`, `agent: <one-line reason>`, `from G-NN (Plan vN)`. A superseded Decision is struck through and points at its replacement: `- ~~**DEC-03** (agent: …): <decision>~~ superseded by DEC-09`. IDs are never reused.

### 9. Brief coverage
A table `| Brief item | Covered by |`. Every Brief bullet or requirement gets a row, mapped to AC IDs, a Scope Out line or a Flagged line. No row is empty: the exit check fails on an empty one.

### 10. Changelog
A table `| Version | Date | Change |`, one row per version. Each row names every ID it changed (`AC-…`, `D-…`, `DEC-…`, token names), and marks typo-level edits `wording`. `/plan` maps these IDs to the Tickets they affect, so an unnamed change is lost to re-planning.
