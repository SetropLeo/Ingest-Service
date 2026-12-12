---
name: general-interviewing-feature-spec
description: Interviews the user with AskUserQuestion to turn a complex but still ambiguous request into a complete spec — scope, affected modules, out of scope, edge cases and a verification criterion — before implementing it. Use it only when the request is genuinely complex (several layers, an open technical trade-off, a vague definition of "done"). A request that can be described in one sentence of a diff does not go through here. It does not implement, does not open a pull request; it returns ready-to-use markdown for the description of the change, for the backend-developer agent.
argument-hint: <original request> [category: bug|feature|improvement]
allowed-tools: [Read, Glob, Grep, AskUserQuestion]
---

Decides whether the request deserves an interview, interviews when it does, and returns a spec. It does not invoke agents or other skills, and does not write any project file.

## Step 0 — Gate

Refuse and return immediately ("the request is already direct; an interview is not needed") when the request fits in one sentence of a diff, or when category, module and expected behavior are already clear. Proceed only with at least one of these signals:
- It touches more than one module (for example, an interface + a service + storage + a queue).
- It changes a public contract: an external interface, a message format, a stored key or document format, a TTL.
- An unresolved technical trade-off (for example, consistency versus write cost, or behavior with several replicas).
- A vague definition of "done".
- A new end-to-end capability.

## Step 1 — Light grounding

Before asking, read what the documentation and the code already answer. Apply the skill `docs-locating-context` (or follow its routing by hand) and `Grep` in `{{SOURCE_DIRECTORY}}`. Do not ask what an ADR or a rule already decides; cite the ADR or rule in the question when it restricts the options.

## Step 2 — Interview (`AskUserQuestion`, up to 4 questions per call)

Ask only what applies, never the obvious:
- **Technical**: affected module(s), an existing pattern to follow, a new or changed contract, compatibility with consumers already in production.
- **Operation**: effect with several replicas, retention/cleanup (TTL), expected metrics and logs, behavior when a dependency fails.
- **Edge cases**: duplicate input, out-of-order input, partial failure, invalid payload, missing permission, reprocessing.
- **Out of scope**: what must not change. This is the most important question against scope creep.
- **Verification criterion**: a reproducible step-by-step (including the automated tests expected).

## Step 3 — Write the spec

Return markdown with these sections, in this order:

```markdown
## Goal
<business goal, in one or two sentences>

## Out of scope
- <what must not change>

## Affected modules and contracts
- <modules, and any contract that changes>

## Edge cases
- <case and expected behavior>

## Verification criterion
1. <reproducible step>

## Technical details
- <answers from Step 2, never generic>
- Documentation consulted: <paths and rule IDs / ADRs>
```

## Output

The complete markdown, for the caller to use as the description of the change (for example, the description input of the `backend-developer` agent). This skill does not decide which use it gets.
