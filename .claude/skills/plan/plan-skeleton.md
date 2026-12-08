---
plan: <project-slug>
version: 1
status: draft
spec_version: <the Spec's version>
approval:
  approved_by:
  approved_at:
  approved_version:
spec_gaps: 0
---

# Plan: <Project name>

## 1. Summary

<How many live Tickets in how many waves; what T-01 and the shared-block owners lay down; where hosting and the README Ticket sit.>

## 2. Architecture decisions

- **AD-01** (agent: <one-line reason>): <decision>
- **Cross-cutting ACs:** <AC-… (owner T-NN), or none>

### 2.1 Shared building blocks

| Block | Path | Owner |
|---|---|---|
| Design tokens as CSS custom properties | `src/styles/tokens.css` | T-01 |

## 3. Build order

- **Wave 1:** T-01
- **Wave 2:** T-02

## 4. Tickets

### T-01 · scaffold the app

- **Commit:** `chore(scaffold)`
- **Blocked by:** none
- **Implements:** <AC IDs>
- **Design Regions:** none
- **Areas:** the repo root, `src/styles/`, `e2e/`, `mock-api/`, `.github/`
- **Standard scaffold:** <the lines of t01-standard.md, copied in full>
- **This project adds:**
  - <the Mock API for the whole Data contract (Spec § Data contract), and anything else T-01 owns>
- **Done when:**
  - <project-specific checks only>

### T-02 · <imperative lower-case title>

- **Commit:** `feat(<scope>)`
- **Blocked by:** T-01
- **Implements:** <AC IDs>
- **Design Regions:** <`D-…` IDs, or none>
- **Areas:** <`paths/it/owns/`>
- **Done when:**
  - <how the ACs must be met>

## 5. Spec gaps

None.

## 6. Changelog

| Version | Date | Spec | Change |
|---|---|---|---|
| 1 | <YYYY-MM-DD> | <spec version> | First Plan. |
