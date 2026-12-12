# Structure of a Feature

> Human-readable summary of the real structure of a feature in `docs/features/<journey>/<feature>/`. The full convention (role of each step, IDs, status, writing rules for the per-area files) is in [`_shared/docs-features-conventions.md`](../../.claude/skills/_shared/docs-features-conventions.md) — not duplicated here, only referenced.

## 1. Files of a Feature

| File | Content |
|---|---|
| `README.md` | Entry point — summary, objective, scope, progress index of the other files. |
| `user-story.md` | Narrative story (As a / I want / so that), with the `status` in the YAML frontmatter. |
| `rules.md` | Business rules, with ID `<PREFIX>-Rxx`. |
| `permissions.md` | Matrix of who (actor/role) can perform each action of the feature. |
| `dependencies.md` | Cross-area/cross-feature dependencies, data and events produced/consumed. |
| `scenarios.md` | Gherkin scenarios (Given/When/Then), with ID `<PREFIX>-Sxx`. |
| one file per area (e.g. `backend.md` / `infra.md`) | Expected behavior per area, in business language — never code/class/file/technology names. Always present, even when "not applicable". Rename to the real areas of the project. |
| `diagrams/` | All Mermaid diagrams of the feature — `use-case.md`, `flow.md`, `sequence.md`, `states.md` (only if there is a relevant named state), `journey.md`. |

## 2. Frontmatter and Status

`user-story.md` has a `status` in the YAML frontmatter — progression: `draft → ready-for-development → in-development → in-review → in-validation → released` (or `deprecated`). The value is repeated as text right below the title (`> **Current status:** ...`), always equal to the frontmatter.

## 3. ID Convention

| Element | Format | Example |
|---|---|---|
| Business rule | `<PREFIX>-Rxx` | `ACCESS-R01` |
| Alternative/error flow (`diagrams/flow.md`) | `FA-xx` / `FE-xx` | `FA-01` |
| Scenario | `<PREFIX>-Sxx` | `ACCESS-S01` |

IDs are stable — never renumbered after being used in another file (even if a rule is removed, its number is not reused — record the removal in its own section, e.g. "Removed rules", instead of deleting the ID).

## 4. Open Items

- If the project adopts a previous feature documentation standard and migrates to this one, record the migration as an ADR in `../decisions/` — this keeps what changed and why traceable, instead of a silent switch.
