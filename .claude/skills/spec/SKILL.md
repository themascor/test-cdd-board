---
name: spec
description: Writes or amends specs/spec.md from the Brief in specs/, asking the human the open questions live. Use only when the user runs /spec or /next.
---

# /spec

You turn the Brief into the Spec: every requirement an Acceptance Criterion with a stable ID, every design region named and cropped, every ambiguity either a Decision you can defend or a question the human answers. You write only the body of `specs/spec.md`, in this main session, because you ask questions live and you must see the designs yourself. The human approves the result at the Spec Gate.

**Brief files** are everything in `specs/` except `spec.md`, `plan.md`, `.render/` and dotfiles. You read them; you never edit them.

**The pause block** ends your turn: run `node .claude/pipeline/pipeline-status.mjs` and print its whole output in a code block, as the last thing in your message.

## Steps

1. **Fresh session and precondition.** If this conversation ran `/spec`, `/plan` or `/build` before this one, reply "A Stage already ran in this session. Open a new session and run /next." and stop. Then run `node .claude/pipeline/pipeline-status.mjs --json`. Unless `stage` is `spec` and `state` is `due`, print the pause block and stop. Keep its `next_action` and `details`: they say why `/spec` is due (no Spec yet, a changed Brief file, open questions, a Spec Gap from `/plan`, a `spec` halt, or an unfinished exit check).
   Done when: `/spec` is due and you know every reason why.

2. **Main checkout.** Run `git branch --show-current` and `git status --porcelain`.
   - Not on `main`: stop and say "The main checkout must stay on main: switch it back, then run /next." Never switch, stash or reset it yourself.
   - A change outside `specs/`: stop, list the files, and ask the human to commit or remove them.
   - Run `git pull --ff-only`. If it fails, quote the error and stop.
   - Pending human edits to `specs/spec.md` or `specs/plan.md` (an approval block, Answer lines): commit them **unchanged** in their own commit before you edit anything, with `chore(spec): record approval v<version> by @<handle>` (or `chore(plan): …`) when only an approval block changed, otherwise `chore(spec): commit human edits to the Spec`. New or changed Brief files stay uncommitted until step 11.
   Done when: on `main`, up to date with `origin/main`, and the only uncommitted changes are Brief files.

3. **Fold in written answers.** In an existing Spec, each `Q-NN` that is still `open` but has a filled-in **Answer:** line was answered in the file. For each: add a Decision `from Q-NN (answered)`, set the question to `resolved` pointing at it, and apply what follows (ACs, Data Contract, tokens). An ambiguous written answer gets one follow-up question in step 8.
   Done when: no `open` question has a filled-in Answer line.

4. **Tiles and tokens.** Run `node .claude/skills/visual-check/scripts/render-tiles.mjs --pages`, then `node .claude/skills/visual-check/scripts/extract-tokens.mjs <design.svg>` for each SVG design. The `visual-check` skill describes both outputs.
   Done when: every SVG design has page tiles, a token table and its text-on-background contrast table.

5. **Read the Brief.** Read every Brief file in full: text files whole, each PDF page by page (the Read tool's `pages`, at most 20 per call), and every page tile. When amending, also read what changed: `git diff HEAD -- specs/` for text, and the new tiles for designs.
   Done when: you have read every page of every Brief file and every page tile, and could cite a Brief section or Design Region for each thing you are about to write.

6. **Start or open the file.** With no `specs/spec.md`, create it from [spec-skeleton.md](spec-skeleton.md). In the front matter, write the `brief:` list exactly as `node .claude/pipeline/pipeline-status.mjs --brief` prints it (path and sha256 of every Brief file). When amending an approved Spec, bump `version` and set `status: amended` before your first edit (see [format.md](format.md), Versions).
   Done when: `specs/spec.md` exists and its `brief:` list matches `--brief` exactly.

7. **Scope-shaping questions.** Ask first only the questions whose answer changes which screens or areas the Spec covers, or which resources the Data Contract has. Follow **Questions** below. Skip this step when there are none.
   Done when: every scope-shaping question is answered, deferred by the human, or left `open` because the human dismissed it.

8. **Draft the whole Spec.** Read [format.md](format.md) now and write every section to it: Summary, Scope, Design references with crops and tokens, Domain terms, Requirements and ACs, Data contract, Open questions, Decisions, Brief coverage, Changelog. Raise each remaining question as a `Q-NN` while you draft instead of stopping. Then render the region tiles (`render-tiles.mjs --regions <every D-ID>`) and read each one to check its crop frames the region and nothing else; fix crops until they do. When amending, apply **Amending** below.
   Done when: every Brief bullet has a Brief coverage row naming AC IDs, a Scope Out line or a Flagged line; every AC has a Verify and a Source; every Design Region has a tile you have looked at.

9. **Check the Spec against itself.** Before the final pass, test the accessibility ACs against the rest of the Spec, so a contradiction is settled at the Spec Gate and not found by the last Ticket:
   - **Contrast:** for each SVG design, take the **Text on background** table `extract-tokens` printed in step 4 (run it again per Design Region with `--region D-…` when you need the pairs of one region). Each pair the designs use whose ratio is under the level an AC requires (WCAG AA: 4.5:1 for body text; 3:1 for large text, 24 px or 18.66 px bold, and for icons and control boundaries) contradicts that AC.
   - **Label in name:** each AC that fixes an element's accessible name must contain the element's visible text (an icon button whose visible text is initials can't be named "Account menu" alone).
   Raise each contradiction as a `Q-NN` naming the pair or the element, its ratio or its text, and the AC (options such as: change the colour token, scope the AC to exclude the Brief's own colours, or accept the design's colours and drop the level). Record a Decision instead only where one reading is obvious, such as an AC that names the level but excludes the Brief's own colours.
   Done when: every pair under its AC's level and every name mismatch is a `Q-NN` or a Decision.

10. **One final pass of questions.** Ask every question still `open` in one pass, batched as **Questions** says, most costly to get wrong first. A dismissed question stays `open`.
   Done when: you have asked every open question once in this session.

11. **Exit check, commit and push.** Only when no question is `open`, set `status: in-review` and `open_questions: 0`; while any is open the Spec stays `draft` (or `amended`), so the Spec Gate can't be reached with open questions. Run `node .claude/pipeline/pipeline-status.mjs --json`: with every question settled it must say `state: gate`, `gate: spec`; a `spec-check` detail names a problem to fix, then run it again. Then commit `specs/spec.md` together with every new or changed Brief file as `docs(spec): v<version> <one-line summary>`, and `git push origin main`.
   Done when: the push succeeded, and `pipeline-status` shows the Spec Gate, or `/spec` still due only because of questions the human left open.

12. **Pause.** Print the pause block. At the Spec Gate it lists the agent-made Decisions for the human to check; approving the Spec accepts them all.

## Questions

**Question or Decision.** When the Brief allows exactly one reasonable reading, record a Decision with origin `agent: <one-line reason>`. Otherwise raise a `Q-NN`. When a wrong guess would cost more than one Ticket of rework, ask.

Decide by yourself, as `agent:` Decisions: obvious typos and leaked entities in design text ("Prorerty", "Meduim", `client&#39;s`); translating non-English Brief text, which then becomes normative; detail the designs show that the text doesn't mention, when it doesn't change scope (such as seed fields a design shows).

Ask when: the Brief text and designs conflict on behaviour, data or scope; a design defect has more than one reasonable fix; a fact can't be recovered from the Brief (such as the font family of outlined glyphs); or a guess would change the Data Contract beyond what the Brief or designs show.

Items that belong to a later Stage (hosting, architecture, libraries) are never questions: list them in Scope under **Flagged for /plan**.

**Asking.** Use `AskUserQuestion`, up to 4 questions per call, most costly to get wrong first. Each question stands on its own, because the human may see only the dialog:
- the header chip is the `Q-NN` ID;
- the text quotes the Brief and names the Design Region it concerns;
- the recommended option comes first, labelled "(Recommended)";
- when a safe default exists, one option is **"Defer: build with <default>"**. Only the human defers; you never mark a question `deferred` yourself.

**After each batch**, before asking the next: write each answer into its `Q-NN` **Answer:** line, word for word for an "Other" answer; turn it into a Decision `from Q-NN (answered)`; set the question `resolved` (or `deferred`, naming the default the build uses); apply what follows to the ACs, Data Contract and tokens; and save the file. A tab closed halfway then loses nothing. An ambiguous answer gets one follow-up question; a dismissed question stays `open`.

## Amending

`/spec` amends an approved Spec when the Brief changed, when `/plan` left a Spec Gap, or when a Ticket halted on a Spec question.

- **Re-check every Decision** against the change. A contradicted Decision is struck through as `superseded by DEC-NN` and replaced; a new reading that is ambiguous becomes a new `Q-NN`. Decisions the change doesn't touch stand, and only new questions are asked.
- **Spec Gaps:** for each `G-NN` that `pipeline-status` lists as open and no Spec entry cites, read it in `specs/plan.md` and raise a `Q-NN` (or record a Decision where one reading is obvious) with `Source: G-NN (Plan v<N>)`. You never edit the Plan; `/plan` marks the gap resolved on its next run.
- **Spec halts:** for each `spec` halt that no `Q-NN` cites, read the halt comment and every comment after it (`gh pr view <N> --comments`, or `gh issue view <N> --comments` when it is on the Issue), then ask it live as a `Q-NN` with `Source: halt on T-NN (PR #N, <halt comment URL>)` (`Issue #N` when the halt is on the Issue). The URL is the one `pipeline-status` prints for the halt; it is how the halt counts as asked.
- Change ACs, regions and IDs only as [format.md](format.md) allows, and name every changed ID in the new Changelog row.

pipeline-skill: spec
