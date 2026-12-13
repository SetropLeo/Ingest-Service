---
name: general-writing-user-story
description: Writes a complete user story — `README.md`, `user-story.md`, `rules.md`, `permissions.md`, `analytics.md` and the text of `diagrams/flow.md` — and writes the files directly into `docs/features/<journey>/<feature>/`, following the standard templates in `_shared/templates/docs-features/`. Use it when the request is a capability that does not exist in the product today (end to end, not an extension of something that already exists). Do not use it for a specific bug/improvement or for an extension of something that already exists — for those, a leaner issue template is enough.
argument-hint: <request or description of the functionality> <journey already resolved by whoever invokes you, if known> [affected area, if already known]
allowed-tools: [Read, Write, Edit, Glob, Grep, AskUserQuestion]
---

This skill performs a single role: turn a feature request into a complete user story — `README.md`, `user-story.md`, `rules.md`, `permissions.md`, `analytics.md`, plus the text (without the Mermaid) of `diagrams/flow.md` — written directly into `docs/features/<journey>/<feature>/`, strictly following the structure of the templates in [templates/docs-features/](../_shared/templates/docs-features/) — without inventing new sections or omitting existing ones. It **does not create or update any GitHub issue, does not write the per-area files / `dependencies.md` / `scenarios.md` / any Mermaid diagram (those belong to other steps of the flow), does not implement anything, does not decide the next step of the pipeline, and does not invoke another skill** — it returns the path of the feature folder so that whoever invoked it can continue the orchestration.

## When to use this flow instead of a standalone issue

A well-structured project has two description paths, for different purposes — do not confuse or mix them:

- **This flow** (`docs/features/`): formal, journey-oriented, meant for a capability that **does not exist today** in the product — end to end, not an extension of something that already exists. It becomes versioned files in the repository, reviewed through pull requests.
- **The leaner issue template** (business first, technical after): meant for the day-to-day of a specific bug/improvement and for a `feature` that is an extension/adjustment within something that already exists (a new field, one more filter, one more validation). It keeps going to a GitHub issue as usual.

Whoever invokes you has already made this decision before calling you; you do not need to (and must not) reevaluate it.

## Step 0 — Determine the journey and the feature slug

Received from whoever invokes you (confirm even if it already looks resolved): the journey slug (kebab-case, **in English**) and, if not yet decided, the feature's own slug (same rule: kebab-case, English, e.g. `access`, not a translation).

- `Glob docs/features/<journey>/<candidate-feature>/` to check whether something with that name already exists (avoid overwriting an in-progress feature without noticing).
- If the feature slug was not defined, propose one from the request (kebab-case, English, short, specific) and confirm/adjust it via `AskUserQuestion` only if there is real ambiguity (more than one plausible name, or a request too generic to name safely). The content/title inside the files is also in English — only the folder and file name follow the kebab-case rule.

The journey itself must already exist at this point (responsibility of `docs-features-scaffold-journey`, run before this skill) — if `docs/features/<journey>/overview.md` does not exist, stop and return that as a blocker to whoever invoked you; do not create the journey on your own (out of this skill's scope).

## Step 1 — Read the templates (single source of truth for the structure)

Read [templates/docs-features/README.md](../_shared/templates/docs-features/README.md), [templates/docs-features/user-story.md](../_shared/templates/docs-features/user-story.md), [templates/docs-features/rules.md](../_shared/templates/docs-features/rules.md), [templates/docs-features/permissions.md](../_shared/templates/docs-features/permissions.md), [templates/docs-features/analytics.md](../_shared/templates/docs-features/analytics.md) and [templates/docs-features/diagrams/feature/flow.md](../_shared/templates/docs-features/diagrams/feature/flow.md) before composing any content — never reimplement the structure from memory. Also read [docs-features-conventions.md](../_shared/docs-features-conventions.md) for the ID conventions (`<PREFIX>-Rxx`, `FA-xx`, `FE-xx`) and the `status` enum.

## Step 2 — Light grounding in the code/docs

Before asking the user anything, locate with Grep/Glob/Read:

- The affected area and its corresponding architecture document (`docs/architecture/c4/<area>/architecture.md`, when it already exists) — to write with the vocabulary and concepts already established in the project, instead of inventing new terms.
- Existing, similar flows/services/rules, so you do not ask something that an existing pattern in the code already answers.
- Other features already written in the same journey (`docs/features/<journey>/*/diagrams/flow.md`), to reuse event/integration conventions already established instead of inventing a variation.

This is not deep implementation investigation — only enough to write a grounded story and reduce obvious questions in Step 3.

## Step 3 — Fill in what is missing via `AskUserQuestion`

Do not invent content for any section — if a needed piece of information is neither in the original request nor answered by Step 2, ask. Cover only what applies (skip what the request/code already answered):

- **Persona and goal** (main story As a / I want / so that, objective, problem solved, expected result): what type of user, what action, what benefit/expected result, what problem it solves.
- **Scope / Out of scope**: what this story solves and what it explicitly should not solve — the second is the most important question for containing scope creep during implementation.
- **Actors and permissions**: who interacts with the feature, and what each role can/cannot do.
- **Flow**: preconditions, entry point, numbered main step-by-step, at least one relevant alternative flow and at least one relevant error flow.
- **Business rules**: conditions, constraints, calculations or validations the feature must respect, and the associated error/success messages. If the story introduces any aggregated/summarized/counted data (metric card, counter, total per type), explicitly record whether there is a navigation path to the individual record behind that number (as its own rule if yes, or as an explicit decision under "Out of scope" if no) — never leave that question unanswered in `rules.md`.
- **Analytics and monitoring events**: when the request or the code already suggests an event pattern — otherwise, record "No analytics or monitoring event identified for this feature" instead of inventing one.

It may take more than one `AskUserQuestion` call (up to 4 questions per call). Do not write the files in Step 4 with a section lacking sufficient answers — filling it with generic content just to "complete" the template is worse than asking again.

## Step 4 — Write the five files (plus the text of `diagrams/flow.md`)

Create the folder `docs/features/<journey>/<feature>/` (slugs in English) and write, with the real content collected in Steps 2-3, without leaving any `[...]` placeholder of the original template in the final result:

- **`user-story.md`**: YAML frontmatter filled in (`title`, `journey`, `status: draft`, the template's default `owners`, `version: 1.0.0`, `last_updated` with today's date). The `> **Current status:** ...` line right below the title reflects the same `status: draft` and `last_updated` as the frontmatter — the two must never diverge. Sections Main story / Context / User need / Expected benefit / Related stories filled in.
- **`README.md`**: Summary / Objective / Problem solved / Scope / Out of scope / Actors / Preconditions / Expected result filled in. The "Documentation status" table keeps the template's standard links, with `User story`, `Rules`, `Permissions`, `Analytics` already as `Done` (you write those four yourself in this call, plus the text of `diagrams/flow.md`), and the remaining rows (diagrams, per-area specifications, `Dependencies`, `Scenarios`) as `Pending` — each one becomes `Done` only when the step that owns that document writes it, later in the flow (see "Progress table" in `docs-features-conventions.md`).
- **`rules.md`**: concrete rules with a stable ID (`<PREFIX>-R01`, `<PREFIX>-R02`...), with their associated error/success messages.
- **`permissions.md`**: a real matrix of actors x actions — never leave a cell with the template's placeholder.
- **`analytics.md`**: concrete events, or the sentence "No analytics or monitoring event identified for this feature" when there genuinely is none — never omit the file.
- **`diagrams/flow.md`**: create the `diagrams/` folder and this file (the only content of `diagrams/` that you write — the other four diagrams belong to whoever is responsible for diagramming, later). Fill in Preconditions, Entry point, numbered Main flow, Alternative flows (`FA-01`, `FA-02`...) and error flows (`FE-01`, `FE-02`...) named specifically for the flow (not generic), Expected result — **leave the "## Diagram" section with the template's example `mermaid` block untouched**; the diagramming step, running right after you in the complete flow, replaces that block with the real diagram, without deleting the text you wrote above it.

## Output

Return: `journey` and `feature` (slugs, in English), the folder path (`docs/features/<journey>/<feature>/`), confirmation that the five files (plus the text of `diagrams/flow.md`) were written, and any pending placeholder coming from `docs-features-scaffold-journey` (e.g. the feature link in `overview.md`) that still needs to be completed. This path feeds the rest of the flow (diagramming, per-area specification, validation).
