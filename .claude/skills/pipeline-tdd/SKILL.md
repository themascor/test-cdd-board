---
name: pipeline-tdd
description: Test-driven development. Use when building a Ticket's behaviour or fixing a bug test-first, red before green, with each test naming the ACs it covers.
user-invocable: false
metadata:
  source: https://github.com/mattpocock/skills/tree/b2fb44151ea2afdfc7a15b5928eff495285e2dc4/skills/engineering/tdd @ b2fb44151ea2afdfc7a15b5928eff495285e2dc4 (MIT)
  edited: for the Pipeline. Seams come from the Plan entry's Seams key, and with none named the implementer picks them and lists them in the PR, never asking a person. Vocabulary comes from the Spec's Domain terms. Refactoring is judged at the reviewer step. Test names cite AC IDs. Red commits type-check and lint clean through a stub that throws, its unused parameters prefixed `_`. Red and green are separate commits, each with the Pipeline-Agent trailer. The description and the vocabulary and seams paragraphs were rewritten, and the call to codebase-design names the Pipeline's copy, pipeline-codebase-design. Named pipeline-tdd so a personal tdd skill can't shadow it. tests.md and mocking.md are unchanged.
---

# Test-Driven Development

TDD is the red → green loop. This skill is the reference that makes that loop produce tests worth keeping: what a good test is, where tests go, the anti-patterns, and the rules of the loop. Every section applies on every cycle: consult them before and during the loop, not after.

Name tests and interfaces in the app's own vocabulary, the Spec's **Domain terms** section (`specs/spec.md` § 4), and follow every `DEC` in the Spec and every `AD` in the Plan in the area you're touching.

## What a good test is

Tests verify behavior through public interfaces, not implementation details. Code can change entirely; tests shouldn't. A good test reads like a specification: "user can checkout with valid cart" tells you exactly what capability exists, and it survives refactors because it doesn't care about internal structure.

See [tests.md](tests.md) for examples and [mocking.md](mocking.md) for mocking guidelines.

## Seams: where tests go

A **seam** is the public boundary you test at: the interface where you observe behavior without reaching inside. Tests live at seams, never against internals.

**Test only at the Ticket's seams.** The Plan entry's **Seams** key names them. When it names none, choose them yourself before writing any test: for each AC, the public interface it is observed through. Write each chosen seam into the PR body's Acceptance Criteria section, with a one-line note on what it catches and what it misses. You decide and record; the reviewer judges the choice. You can't test everything, so fixing the seams up front is how testing effort lands on the critical paths and complex logic instead of every edge case.

When the shape of that interface is itself in question (how deep the module is, where the seam belongs, what the interface should expose), call the Skill tool with "pipeline-codebase-design" for the vocabulary. It is the shared source of the module, interface, depth, seam, adapter, leverage and locality terms, and it is a reference to consult, not a session to run.

## Anti-patterns

- **Implementation-coupled**: mocks internal collaborators, tests private methods, or verifies through a side channel (querying the database instead of using the interface). The tell: the test breaks when you refactor but behavior hasn't changed.
- **Tautological**: the assertion recomputes the expected value the way the code does (`expect(add(a, b)).toBe(a + b)`, a snapshot derived by hand the same way, a constant asserted equal to itself), so it passes by construction and can never disagree with the code. Expected values must come from an independent source of truth: a known-good literal, a worked example, the spec.
- **Horizontal slicing**: writing all tests first, then all implementation. Bulk tests verify _imagined_ behavior: you test the _shape_ of things rather than user-facing behavior, the tests go insensitive to real changes, and you commit to test structure before understanding the implementation. Work in **vertical slices** instead: one test → one implementation → repeat, each test a **tracer bullet** that responds to what the last cycle taught you.

## Rules of the loop

- **Red before green.** Write the failing test first, then only enough code to pass it. Don't anticipate future tests or add speculative features.
- **One slice at a time.** One seam, one test, one minimal implementation per cycle.
- **Test names cite ACs.** Each test name starts with the AC IDs it covers: `it('AC-DASH-04: switching tabs filters the rows', …)`. CI's `ac-trace` finds the ACs a PR implements through these names.
- **Red type-checks and lints clean.** Before the test, write the new signature as a stub that throws `new Error('not implemented')`, so the red commit compiles and the test fails at runtime, not at the type-check. Prefix every parameter the stub doesn't use with `_` (`format(_amount: number): string { throw new Error('not implemented'); }`): the project's ESLint ignores `_`-prefixed names, so the pre-commit lint lets the red commit through. Don't reach for `void x;` or interpolating the parameters into the message.
- **Two commits per cycle.** Commit the failing test (red), then the code that passes it (green), separately: the reviewer reads the pair as test-first evidence. Every commit carries the trailer `Pipeline-Agent: <agent> T-NN`, for example `git commit -m "test(dashboard): AC-DASH-04 tabs filter rows" -m "Pipeline-Agent: implementer T-04"`.
- **Refactoring is not part of the loop.** It is judged at the reviewer step, not in the red → green implementation cycle.

pipeline-skill: pipeline-tdd
