---
spec: <project-slug>
version: 0.1
status: draft
brief:
  - path: specs/<file>
    sha256: <hex>
approval:
  approved_by:
  approved_at:
  approved_version:
open_questions: 0
---

# Spec: <Project name>

## 1. Summary

<What the app is, its screens, its audience: two to four sentences.>

## 2. Scope

**In scope:** <…>

**Out of scope:** <each item with its reason>

**Flagged for /plan:** <Brief items for a later Stage, such as hosting; or "none">

## 3. Design references

| Region | File | Crop (x, y, w, h) | Tile | Notes |
|---|---|---|---|---|
| `D-<SCREEN>.<region>` | <design file> | <x>, <y>, <w>, <h> | `specs/.render/D-<SCREEN>.<region>.png` | |

### 3.1 Design tokens

| Token | Value | Source |
|---|---|---|
| `color.page` | `#RRGGBB` | <SVG element> |

## 4. Domain terms

- **<Term>**: <meaning> (<example>)

## 5. Requirements and acceptance criteria

Tests name the ACs they cover (`AC-DASH-04: switching tabs filters rows`), and each PR lists the ACs it implements (`Implements: AC-DASH-04`).

### 5.1 <Area> (`<AREA>`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-<AREA>-01 | <one testable line> | <unit, e2e, visual, token, lint, ci, review> | <Brief section, D-…> |

## 6. Data contract

Paths are served under `/api`. Query parameters use json-server v0 names.

| Resource | Endpoint | Query support | Used by |
|---|---|---|---|
| <resource> | `GET /<resource>` | `_page`, `_limit`, `_sort`, `_order` | AC-<AREA>-01 |

## 7. Open questions

None.

## 8. Decisions

None.

## 9. Brief coverage

| Brief item | Covered by |
|---|---|
| <Brief section · item> | <AC IDs, or Out of scope: …, or Flagged for /plan: …> |

## 10. Changelog

| Version | Date | Change |
|---|---|---|
| 0.1 | <YYYY-MM-DD> | First write-up from the Brief. |
