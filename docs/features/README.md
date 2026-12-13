# Product Features

> Journey catalog. The content of each journey (objective, audience, features, diagrams) lives in `<journey>/overview.md` and is not duplicated here. See [`../standards/feature-template.md`](../standards/feature-template.md) for the structure of a feature, and [`docs-features-conventions.md`](../../.claude/skills/_shared/docs-features-conventions.md) for the full convention (role of each step, IDs, status).

No journey has been created yet.

| Journey | Description | Status |
|---|---|---|

## How to create a journey or a feature

1. New journey: the skill `docs-features-scaffold-journey` creates `<journey>/overview.md` and adds its line to this table.
2. New feature inside a journey: the skill `general-writing-user-story` creates `<journey>/<feature>/` with its business files and the text of `diagrams/flow.md`.
3. Diagrams (Mermaid): the skill `docs-features-diagramming`, always after step 2.
4. The blank templates these skills use are in [`.claude/skills/_shared/templates/docs-features/`](../../.claude/skills/_shared/templates/docs-features/). Do not rebuild the structure from memory.

## Open Items

- Which capability becomes the first journey? The first entry of this table is created with it.
