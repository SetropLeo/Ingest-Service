---
name: general-triaging-new-requests
description: Detects when the user asks, in natural language, for a new demand (bug, improvement, feature, documentation or chore) in this repository (Ingest Service) and asks how to proceed — implement it now with the backend-developer agent, or follow the manual process. Looks up the context in the documentation (docs-locating-context) before asking. Do not use it for trivial requests (a typo, a question about the code) or to continue something already agreed in the conversation.
argument-hint: [description of the demand]
allowed-tools: [Read, Glob, Grep, AskUserQuestion, Skill]
---

Classifies the request, asks how the user wants to proceed, and stops. It does not invoke agents and does not implement anything. Implementation belongs to `backend-developer`; whoever runs the conversation triggers it afterward, with the category and the description this skill produces.

## Step 1 — Context in the documentation

Invoke `docs-locating-context` with the request. The briefing feeds the summary of the request and reveals whether it conflicts with an ADR or a rule. If it does, tell the user before going on.

## Step 2 — Category

| Signal in the request                                         | Category      |
|---------------------------------------------------------------|---------------|
| "fix", "bug", "error", "doesn't work", "broken"               | `bug`         |
| "add", "create", "new feature", "implement"                   | `feature`     |
| "improve", "optimize", "adjust", "refactor"                   | `improvement` |
| "document", "update the docs"                                 | `docs`        |
| "configure", "setup", "dependency", "pipeline", "cleanup"     | `chore`       |

If the category is genuinely ambiguous, ask in the same question as Step 3.

## Step 3 — Ask how to proceed

`AskUserQuestion`: **question** "How do you want to proceed with the new task?", **header** "New task", options:
1. "Implement now with backend-developer" — branch from `master`, implement, validate, commit and open the pull request.
2. "Manual process" — implement locally, with no branch, commit or pull request.

Do not go on without an answer.

## Step 4a — Implement with backend-developer

If the request is genuinely complex (the criteria are in `general-interviewing-feature-spec`), invoke that skill first and use the markdown it returns as the description. Otherwise, the description is the request itself, written as one or two clear sentences.

Return the category and the description to the caller, ready for `backend-developer`. Stop here.

## Step 4b — Manual process

No branch, commit, push, pull request. Investigate the code, guided by the briefing. Make the smallest change that solves the request. Validate it with `{{BUILD_COMMAND}}`, `{{LINT_COMMAND}}` and `{{TEST_COMMAND}}`, as defined in [pr-conventions.md](../_shared/pr-conventions.md). If they are not defined yet, say so. Report the changed files. Committing and opening a pull request are left to the user.

## Step 5 — Summary

Category, the path chosen, and the result: the input prepared for `backend-developer`, or the list of changed files. Keep it short.
