---
name: docs-features-scaffold-journey
description: Ensures a journey exists in `docs/features/<journey>/` before a new feature is written inside it — creates `overview.md` and adds/updates the line in the `docs/features/README.md` catalog when the journey does not exist yet; no-op when it already exists. Does not create the journey's diagrams (`diagrams/journey.md`, `diagrams/interactions.md`) — those belong to whoever is responsible for diagramming (skill `docs-features-diagramming`), triggered afterward, in the same orchestration. Use it always as the first step of the new-user-story flow, before `general-writing-user-story`.
argument-hint: <journey name, kebab-case> [context of the original request, to infer objective/audience]
allowed-tools: [Read, Write, Edit, Glob, Grep, AskUserQuestion]
---

Command: given the slug of a journey (kebab-case, **in English** — see "General conventions" in `docs-features-conventions.md`), ensure it exists in `docs/features/` before any feature is written inside it.

## Step 1 — Check whether the journey already exists

`Glob docs/features/<journey>/overview.md`. If it exists: **no-op** — return the journey's path without writing anything. Do not rewrite `overview.md` or the diagrams in `diagrams/`, even if they look outdated; that is journey maintenance, outside the scope of this skill (whoever notices the divergence reports it to the caller, and does not fix it here).

## Step 2 — If it does not exist, collect the minimum content

Read the context of the original request received as input. If the objective, audience and success indicators of the journey can already be safely inferred from the request, proceed without asking. Otherwise, a single `AskUserQuestion` call covering what is missing:
- **Journey objective**: what the user wants to achieve, more broadly (not the specific feature that motivated the creation — the journey is bigger than one feature).
- **Audience**: what type of user goes through this journey.
- **Success indicators**: 2-4 metrics that would show the journey is working well.

## Step 3 — Write `overview.md`

Read [templates/docs-features/overview.md](../_shared/templates/docs-features/overview.md) as the single source of the structure — never reimplement it from memory. The "Diagrams" section of the template already links to `./diagrams/journey.md` and `./diagrams/interactions.md` — **do not create those two files here** (nor the `diagrams/` folder); that belongs to whoever is responsible for diagramming (skill `docs-features-diagramming`), triggered right after in the same orchestration, which can only draw the journey diagram once `general-writing-user-story` knows the feature's slug/content.

- `overview.md`: fill Objective/Audience/Indicators with the content from Step 2. The "Features" section starts with just the feature that originated this journey (the exact link to `./<feature>/user-story.md` can only be filled in after `general-writing-user-story` defines the feature's slug — if this step runs before that, leave the list empty with a placeholder `<to be filled after the first feature is written>` and flag it in the output, so the caller completes it later).

## Step 4 — Create or update the catalog

`Glob docs/features/README.md`. If it does not exist, create it from [templates/docs-features/readme-catalog.md](../_shared/templates/docs-features/readme-catalog.md). Add (or confirm that there already is) a line for this journey: name linking to `./<journey>/overview.md`, a short one-line description, and status `In development` (every new journey enters this way — nobody creates a journey already "available").

## Output

Return: `journey` (slug), the folder path (`docs/features/<journey>/`), whether it was new or already existed, and any pending placeholder (e.g. the feature link in `overview.md`) that the caller must complete later. Remind the caller that the journey's diagrams (`diagrams/journey.md`, `diagrams/interactions.md`) still need the skill `docs-features-diagramming`.
