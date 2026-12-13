# Product Features

> Journey catalog. The content of each journey (objective, audience, features, diagrams) lives in `<journey>/overview.md` and is not duplicated here. See [`../standards/feature-template.md`](../standards/feature-template.md) for the structure of a feature, and [`docs-features-conventions.md`](../../.claude/skills/_shared/docs-features-conventions.md) for the full convention (role of each step, IDs, status).

The diagram of how the journeys connect is in the [system map](./system-map.md).

| Journey | Description | Status |
|---|---|---|
| [Event intake](./event-intake/overview.md) | A sender hands a patient event to the service and gets an immediate answer | In development |
| [Event processing](./event-processing/overview.md) | Accepted events are processed in the background, in order for each patient, despite stops and failures | In development |
| [Service operations](./service-operations/overview.md) | The people who run the service see the state of the queue and the health of the service | In development |

**About the status.** The features of the three journeys are implemented and run on a local machine, with a simulated external system. Nothing is in production and there is no other environment, so no journey is marked "Available". For the same reason each story is marked `in-review`, not `released`.

## How to create a journey or a feature

1. New journey: the skill `docs-features-scaffold-journey` creates `<journey>/overview.md` and adds its line to this table.
2. New feature inside a journey: the skill `general-writing-user-story` creates `<journey>/<feature>/` with its business files and the text of `diagrams/flow.md`.
3. Diagrams (Mermaid): the skill `docs-features-diagramming`, always after step 2.
4. The blank templates these skills use are in [`.claude/skills/_shared/templates/docs-features/`](../../.claude/skills/_shared/templates/docs-features/). Do not rebuild the structure from memory.

## Open Items

- When does a journey become "Available"? There is no environment beyond local execution, and no release process is defined.
