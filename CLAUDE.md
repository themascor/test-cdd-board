# CLAUDE.md

This repo is a Pipeline run: it builds one app from the Brief in `specs/`, Stage by Stage, one PR per Ticket. Where the run stands comes from `node .claude/pipeline/pipeline-status.mjs`.

## Rules for every session and agent

- The main checkout stays on `main`. Ticket work happens in the Ticket's worktree under `.claude/worktrees/`.
- Code reaches `main` only through a Ticket PR, merged by a human.
- Only documents under `specs/` are pushed straight to `main`.
- The `approval` blocks in `specs/spec.md` and `specs/plan.md` belong to the human, who fills them in by hand.
- Brief files in `specs/` are read-only source material.
- Everything written is in English: code, comments, documents, Issues, PRs and commit messages.

When a Pipeline term (Ticket, Halted Ticket, Spec Gap …) is unclear, read `.claude/pipeline/GLOSSARY.md`.

@.claude/stack/angular/CLAUDE.angular.md
