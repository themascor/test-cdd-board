# Spec-Driven Workspace Template

A copyable workspace that lets Claude Code, run from VS Code, take a client's Brief to a ready-for-review pull request, using subagents and a human approval step.

## Language

**Brief**:
The raw client input for a project: a requirements document, design files and any loose notes, dropped unchanged into `specs/`.
_Avoid_: spec (for raw input), assignment, requirements doc

**Spec**:
The structured, human-approved document derived from a Brief, holding requirements, acceptance criteria and resolved open questions. Agents build from the Spec, never directly from the Brief.
_Avoid_: brief, PRD, plan

**Workspace Template**:
The stack-specific set of agent configuration, conventions and tooling copied into a new project folder. It contains no application: the app is scaffolded by the first Ticket, from files the template keeps for it.
_Avoid_: boilerplate, starter, scaffold

**Pipeline**:
The end-to-end flow the Workspace Template drives, from Brief to Spec to tickets to code to a ready-for-review pull request.
_Avoid_: workflow, cycle

**Plan**:
The human-approved breakdown of an approved Spec into Tickets, with Architecture Decisions and the order Tickets depend on each other. It is approved through its own Approval Gate before any Ticket is published. It says how the Spec is built, never what is built.
_Avoid_: roadmap, backlog, spec

**Ticket**:
One unit of work from the Plan, published as a GitHub Issue and built as exactly one pull request. It covers named Acceptance Criteria. The first Ticket of every Plan scaffolds the app.
_Avoid_: task, story, issue (when the Plan's unit is meant)

**Follow-up Ticket**:
A Ticket that a re-plan adds to change work a merged Ticket already built. It follows that Ticket instead of reopening it, because a merged Ticket is never changed.
_Avoid_: reopened ticket, patch ticket, fix-up

**Halted Ticket**:
A Ticket that `/build` has stopped working on until a human acts, because an agent could not finish it or the review limit was reached. It says what went wrong and what the human can do; the human's action is what restarts it.
_Avoid_: blocked, failed, stuck

**Stage**:
One step of the Pipeline, started by its own command in a fresh session. It picks up the saved state left by the previous Stage and leaves state for the next one.
_Avoid_: phase, step

**Approval Gate**:
A point between Stages where the Pipeline halts until a human approves. There are three: Spec approval, Plan approval and PR review.
_Avoid_: checkpoint, sign-off

**Acceptance Run**:
Proof that the Workspace Template works: a fresh copy given only a Brief drives the Pipeline to done, with every Ticket merged through its PR Gate, and the human doing nothing the Pipeline did not ask of them.
_Avoid_: smoke test, dogfood

**Acceptance Criterion**:
A one-line, testable requirement in the Spec with a stable ID (`AC-<AREA>-<NN>`), a way to verify it and a source in the Brief. Tests and PRs cite it by ID.
_Avoid_: requirement (when an ID is meant), user story

**Design Region**:
A named crop of a Brief design file (`D-<SCREEN>.<region>`), given in design coordinates, that Acceptance Criteria and visual checks refer to.
_Avoid_: screenshot, mockup section

**Data Contract**:
The part of the Spec that fixes the backend interface the app relies on: resources, endpoints, query parameters and the response shapes of custom endpoints. It is taken from the Brief and is authoritative over any server that implements it.
_Avoid_: API spec, schema, endpoint list

**Mock API**:
A stand-in backend that serves the Data Contract exactly, with seed data, for projects whose Brief supplies no real backend.
_Avoid_: fake backend, stub server, json-server (when the role is meant)

**Open Question**:
An ambiguity in the Brief that only a human can settle, recorded in the Spec as `Q-NN` with options and a recommendation. The Spec cannot be approved while any is still open. It keeps the name after it is answered; its status says where it stands.
_Avoid_: clarification, issue

**Decision**:
A settled choice recorded in the Spec as `DEC-NN` that binds the build. It is either a human's answer to an Open Question or the agent's own call where the Brief allows exactly one reasonable reading, and it records which.
_Avoid_: assumption, ADR

**Architecture Decision**:
A settled choice about how the app is built, recorded in the Plan as `AD-NN` and binding every Ticket. Like a Decision, it records whether a human answered it or the agent made the call.
_Avoid_: ADR, architecture notes, DEC (which is the Spec's)

**Spec Gap**:
Something `/plan` finds that the Spec leaves open (behaviour, data or scope), recorded in the Plan as `G-NN` and handed back to `/spec`, which settles it as an Open Question or a Decision. The Plan cannot reach its Approval Gate while any is open.
_Avoid_: open question (when found during planning), blocker
