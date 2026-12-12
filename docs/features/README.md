# Product Features

> Journey catalog. The actual content of each journey (objective, audience, features, diagrams) lives in `<journey>/overview.md` — not duplicated here. See [`../standards/feature-template.md`](../standards/feature-template.md) for the full structure of a feature, and [`.claude/skills/_shared/docs-features-conventions.md`](../../.claude/skills/_shared/docs-features-conventions.md) for the full convention (role of each step, IDs, status).

| Journey | Description | Status |
|---|---|---|
| {{Journey name}} | {{one-line short description}} | {{In development / Available / Planned}} |

## How to create a new journey/feature

1. New journey: the skill `docs-features-scaffold-journey` creates `<journey>/overview.md` and adds the line to this table.
2. New feature inside an existing journey: the skill `general-writing-user-story` creates `<journey>/<feature>/` with the five business files (`README.md`, `user-story.md`, `rules.md`, `permissions.md`) plus the text of `diagrams/flow.md`.
3. Diagrams (Mermaid): the skill `docs-features-diagramming`, always after step 2.
4. The blank templates used by the skills above live in [`.claude/skills/_shared/templates/docs-features/`](../../.claude/skills/_shared/templates/docs-features/) — never reimplement the structure from memory.

## Open Items

- No journey has been created yet in this template — the first real entry in this table comes with the first journey of the product.
