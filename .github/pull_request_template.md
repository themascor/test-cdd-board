## 1. Ticket

<!-- T-NN · Closes #N   (the Ticket and its Issue, which merging this PR closes) -->

## 2. Summary

<!-- Two or three sentences: what this PR adds, in the app's own terms. -->

## 3. Acceptance Criteria

<!--
First line: "Implements: AC-…, AC-…", the ACs this PR implements (as the Plan entry says),
or "Implements: none". The ac-trace check reads it.
Then one row per AC:

| AC | Verified by | Status |
|---|---|---|
| AC-AREA-01 | the test names that cite it, or how it was checked | done |

Then the test seams chosen, when the Plan entry names none.
-->

## 4. Visual check

<!--
One row per Design Region this PR touches: the design tile, the app screenshot and the
verdict (match, minor or mismatch). Write "No Design Regions" when the entry names none.

| Region | Design | App | Verdict |
|---|---|---|---|
| D-SCREEN.region | ![D-SCREEN.region design](./D-SCREEN.region.png) | ![D-SCREEN.region app](./D-SCREEN.region.app.png) | match |
-->

## 5. Deviations & decisions

<!--
Required. Every place the code departs from the Spec, an AD or the Plan entry, each with its
reason, and any answer a human gave in a comment. Write "None" when nothing deviates.
-->

## 6. Reviewer

<!-- Filled in by ticket-mark ready: "Passed in round N: <review comment link>". -->

## 7. How to try it

<!-- The commands to run it locally against the Mock API (npm run start:api, then npm start in a second terminal), and the route to open. Then anything the person must do outside the code (create a hosting service, an account or a credential, and report back a URL or a value), whether before or after merging: the builder also reports it as Needs from you, and /build opens a person-action Issue for it. -->

<!-- At the PR Gate: run /code-review <PR number> --comment in Claude Code for a second opinion, posted as line comments. To send this PR back to its builder, comment /rework followed by what to change (or add the pipeline:rework label), then run /next. -->
