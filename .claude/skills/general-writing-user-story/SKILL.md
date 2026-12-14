---
name: general-writing-user-story
description: Writes the file of a new feature in `docs/features/<feature>.md` and adds it to the catalog in `docs/features/README.md`, following the feature file format of `docs/standards/documentation.md`. Use it when the request is a capability that does not exist in the product today (end to end, not an extension of something that already exists). Do not use it for a specific bug or improvement.
argument-hint: <request or description of the functionality>
allowed-tools: [Read, Write, Edit, Glob, Grep, AskUserQuestion]
---

Turn a feature request into one feature file plus its catalog entry. It does not implement, does not create a GitHub issue, does not decide the next step and does not invoke other skills.

## Step 1 — Read the format

Read [`docs/standards/documentation.md`](../../../docs/standards/documentation.md), the single source of truth for the structure, the length, the diagrams and the IDs. Read [`docs/features/README.md`](../../../docs/features/README.md) and one existing feature file as the example to follow.

## Step 2 — Ground the request

Search `docs/` and `src/` for what already answers the request, and use the vocabulary already there. Choose a kebab-case file name in English and check that no file has it. Choose an ID prefix that no other feature uses.

## Step 3 — Ask what is missing

Do not invent content. Ask with `AskUserQuestion` only what neither the request nor Step 2 answers:

- who wants it, what they do and why;
- what it does and, above all, what it does not do;
- who can call it;
- the main flow, the alternative flows and the errors;
- the rules and limits.

## Step 4 — Write

1. `docs/features/<feature>.md`, with the parts listed in the standard, in business language and without placeholders.
2. `docs/features/README.md`: the row in the catalog table, the node and the edges in the diagram, and the sentence that says which features are implemented. A feature not built yet is said to be so, both there and at the top of its file. Draw only connections that some document states.

## Output

The paths written, the ID prefix and the questions left open.
