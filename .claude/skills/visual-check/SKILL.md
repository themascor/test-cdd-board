---
name: visual-check
description: Renders the Brief's designs as tiles, extracts exact design tokens from SVG source, and lays app screenshots beside the tiles to judge a Design Region. Use when /spec needs tiles or tokens, or when checking built UI against the designs.
user-invocable: false
---

# Visual check

Three scripts, each run from the root of the checkout you work in: the Ticket worktree when building or reviewing, the main checkout in `/spec`. Every output lands in that checkout's `specs/.render/`, which is gitignored and never shared between checkouts. Each script prints JSON (or markdown) naming every file it wrote; read those files with the Read tool.

## Design tiles: `render-tiles.mjs`

```bash
node .claude/skills/visual-check/scripts/render-tiles.mjs                         # pages and every Design Region
node .claude/skills/visual-check/scripts/render-tiles.mjs --pages                 # whole designs only (before the Spec has regions)
node .claude/skills/visual-check/scripts/render-tiles.mjs --regions D-DASH.nav,D-DASH.header
```

- **Pages:** `specs/.render/pages/<design>[-N].png`, each SVG design at full width, cut into tiles at most 1,930 px tall.
- **Regions:** `specs/.render/<D-ID>[-N].png`, from the Crop column of the Spec's Design references table. A crop that isn't four numbers gets no tile, and the output's `notes` says so.
- A tile is re-rendered only when it is missing, older than its design, or its crop changed. `--force` renders everything.
- A PDF in the Brief isn't rendered: read it with the Read tool, whose `pages` parameter shows each page as an image.

## Design tokens: `extract-tokens.mjs`

```bash
node .claude/skills/visual-check/scripts/extract-tokens.mjs specs/<design>.svg
node .claude/skills/visual-check/scripts/extract-tokens.mjs specs/<design>.svg --crop 137,180,1036,551
node .claude/skills/visual-check/scripts/extract-tokens.mjs --region D-DASH.work-queue
```

It reads the SVG source and prints four tables: every colour (with its fill and stroke uses and its largest shape), every `rx` radius, the largest rectangles with their exact positions, and **text on background**: each text colour with the colour of the shapes it sits on (composited with their opacities) and their WCAG contrast ratio, lowest first. Outlined text shows up as paths, so text colours appear too; the contrast table counts a solid-filled path up to 64 px tall with 12 or more commands as text, so small icons are in it as well. `/spec` checks its accessibility ACs against that table (R-SPEC-18). Token values come from these tables, never from eyeballing a tile. Two traps: a stroke is centred on the shape edge, so `rx="23.5"` with a 1 px stroke draws a 24 px outer radius, and a rect at `137.5` with a 1 px stroke has its outer edge at 137. Font families can't be recovered from outlined glyphs.

## App beside design: `screenshot.mjs`

Only in a checkout where T-01 is built (it uses the project's own Playwright and npm scripts).

```bash
node .claude/skills/visual-check/scripts/screenshot.mjs --shot /dashboard=D-DASH.header,D-DASH.nav --shot /accounts/1=D-ACCT.header
```

Each `--shot` is the app route that shows the regions, then the region IDs. The script renders any missing tiles, starts the Mock API and the app on this checkout's ports, screenshots each region at 1920 width with the same crop as its tile, stops both servers, and writes per region:

- `specs/.render/<D-ID>.png`: the design tile;
- `specs/.render/<D-ID>.app.png`: the app, same crop;
- `specs/.render/<D-ID>.compare.png`: the two side by side, labelled.

Exit 2 means a port is busy or a server didn't start: the message names the process or quotes the server log. A busy port is usually a server you left running; stop it and run again. `--wait-for '<css>'` waits for an element before each shot, for regions that load data.

## Judging a region

Read the compare image, then the tile and the app shot on their own when detail is small. Give each Design Region touched one verdict:

| Verdict | When | Blocking |
|---|---|---|
| `mismatch` | a missing element, the wrong order or layout, the wrong colour role, or wrong copy | yes |
| `minor` | spacing drift beyond what the token assertions check, font rendering, mock data differing from the design's sample data | no, noted |
| `match` | side by side, nothing above applies | no |

Copy is judged after the Spec's `DEC` corrections (a typo the Spec fixed is correct in the app). Exact colours, radii and container rectangles are asserted in e2e by the token helper, so the verdict is about what those assertions can't see.

pipeline-skill: visual-check
