# Structure of a Feature

> Summary of the structure of a feature in `docs/features/<journey>/<feature>/`. The full convention (role of each step, IDs, status, writing rules of the per-area files) is in [`docs-features-conventions.md`](../../.claude/skills/_shared/docs-features-conventions.md): it is referenced here, not duplicated.

## 1. Files of a Feature

| File | Content |
|---|---|
| `README.md` | Entry point: summary, objective, scope, progress index of the other files |
| `user-story.md` | Narrative story (As a / I want / so that), with the `status` in the YAML frontmatter |
| `rules.md` | Business rules, with ID `<PREFIX>-Rxx` |
| `permissions.md` | Matrix of who (actor or role) can perform each action of the feature |
| `analytics.md` | Analytics and monitoring events: name, moment, origin, properties, purpose, privacy |
| `dependencies.md` | Cross-area and cross-feature dependencies, data and events produced or consumed |
| `scenarios.md` | Gherkin scenarios (Given/When/Then), with ID `<PREFIX>-Sxx` |
| `backend.md`, `infra.md` | Expected behaviour of each, in business language: never code, class, file or technology names. Always present, even when "not applicable" |
| `diagrams/` | Every Mermaid diagram of the feature: `use-case.md`, `flow.md`, `sequence.md`, `states.md` (only when there is a relevant named state), `journey.md` |

The service has no user interface, so there is no file for screens, web or mobile.

## 2. Frontmatter and Status

`user-story.md` has a `status` in its YAML frontmatter, with this progression: `draft → ready-for-development → in-development → in-review → in-validation → released` (or `deprecated`). The value is repeated right below the title (`> **Current status:** ...`), always equal to the frontmatter.

## 3. ID Convention

| Element | Format | Example |
|---|---|---|
| Business rule | `<PREFIX>-Rxx` | `ACCESS-R01` |
| Alternative or error flow (`diagrams/flow.md`) | `FA-xx` / `FE-xx` | `FA-01` |
| Scenario | `<PREFIX>-Sxx` | `ACCESS-S01` |

IDs are stable: never renumbered after being used in another file. A removed rule keeps its number, which is recorded in its own section (e.g. "Removed rules") and not reused.

## 4. Open Items

- Who writes `backend.md`, `infra.md`, `dependencies.md` and `scenarios.md`? No step of the current flow is named for them. Decide it with the first feature.
