---
name: docs-features-diagramming
description: Procedure for creating/updating the Mermaid diagrams of `docs/features/` — the map of the whole system (`system-map.md`), the interaction of a journey with the others (`<journey>/diagrams/interactions.md`), the internal diagram of a journey's features (`<journey>/diagrams/journey.md`), and the five diagrams of a feature (`<feature>/diagrams/{use-case,flow,sequence,states,journey}.md`) — following a fixed convention of diagram type (flowchart/sequenceDiagram/stateDiagram-v2/journey) and visual notation. Used by whoever is responsible for diagramming, on demand and in a single pass of the new-user-story flow, right after `general-writing-user-story`.
argument-hint: <target: system-map | journey <slug> | feature <journey-slug>/<feature-slug>> <mode: create | update>
allowed-tools: [Read, Write, Edit, Glob, Grep, WebSearch]
---

Command: given a target (`system-map`, a journey, or a feature) and a mode (`create` when the file does not exist yet, `update` when it already exists and must reflect a new/changed feature), produce the corresponding Mermaid diagram file(s) in `docs/features/`, strictly following the templates in [templates/docs-features/diagrams/](../_shared/templates/docs-features/diagrams/) and [templates/docs-features/system-map.md](../_shared/templates/docs-features/system-map.md).

## Where each diagram lives

```
docs/features/
├── system-map.md                        ← map of the whole system (all journeys)
└── <journey>/                           ← kebab-case, English
    ├── diagrams/
    │   ├── journey.md                   ← features of this journey, among themselves
    │   └── interactions.md              ← this journey x the other journeys
    └── <feature>/                       ← kebab-case, English
        ├── README.md                    ← links to diagrams/
        └── diagrams/
            ├── use-case.md              ← who takes part, what each actor wants
            ├── flow.md                  ← text (from general-writing-user-story) + Mermaid (yours)
            ├── sequence.md              ← interaction between systems, NON-technical language
            ├── states.md                ← only if the feature has relevant named states
            └── journey.md               ← experience perceived by the user IN this feature
```

**Watch out for the duplicated name**: `<journey>/diagrams/journey.md` (the features of a journey, among themselves) and `<feature>/diagrams/journey.md` (a user's experience within a feature) are different files with the same file name, in different folders — the full path always disambiguates. The templates are organized in their own subfolders to avoid confusing one with the other: [templates/docs-features/diagrams/journey/](../_shared/templates/docs-features/diagrams/journey/) (journey level) and [templates/docs-features/diagrams/feature/](../_shared/templates/docs-features/diagrams/feature/) (feature level). This subdivision exists only in the template storage; the generated real file does not get that extra folder (`<journey>/diagrams/journey.md`, never `<journey>/diagrams/journey/journey.md`).

No diagram is embedded in `overview.md`/`README.md`/`user-story.md` — those files only link into the corresponding `diagrams/` folder.

## The nine targets

| File | Level (C4-like) | Mermaid type | Audience/language | Mandatory? |
|---|---|---|---|---|
| `docs/features/system-map.md` | Context of the whole system | `flowchart` with a `subgraph` per journey | Business | Always |
| `<journey>/diagrams/interactions.md` | Context of one journey | `flowchart` | Business | Always |
| `<journey>/diagrams/journey.md` | Features within the journey | `flowchart` | Business | Always |
| `<feature>/diagrams/use-case.md` | Use case of the feature | `flowchart` (simulates a UML use-case diagram) | Business | Always |
| `<feature>/diagrams/flow.md` | Flow of a feature | `flowchart` | Business | Always |
| `<feature>/diagrams/sequence.md` | Interaction between systems | `sequenceDiagram` | Business (generic roles, never a real technical name) | Always |
| `<feature>/diagrams/states.md` | State machine of the feature | `stateDiagram-v2` | Business | Only when the feature has relevant named states |
| `<feature>/diagrams/journey.md` | Experience perceived in the feature | `journey` (or `flowchart` if `journey` does not fit) | Business | Always |

This table is deliberately inspired by the levels of the [C4 model](https://c4model.com/introduction) (Context → Container → Component), adapted to the reality of `docs/features/` (journey/feature instead of generic container/component): each level exists for a different question and audience.

## Why each diagram type

`flowchart` is for linear/branching processes — decisions and actions leading to an outcome. `sequenceDiagram` is for messages ordered in time between actors/systems. `stateDiagram-v2` is for a state machine — what is possible from a state, not the step-by-step path to get there. The Mermaid `journey` type is for a person's subjective experience across steps, with a "satisfaction"/priority note per step — different from `flowchart`, which describes the system's process, not the perception of who uses it.

Applied here:
- **`system-map.md`, `interactions.md`, `journey.md` (journey), `use-case.md`, `flow.md`** → `flowchart TD`.
- **`sequence.md`** → `sequenceDiagram`, always in non-technical language.
- **`states.md`** → `stateDiagram-v2`, only when the feature really revolves around a named state machine with its own transitions. Do not create it by default — most features have no state of their own substantial enough to justify it.
- **`journey.md` (feature)** → the Mermaid `journey` type; if the experience has few steps or is more decision than sequence, use `flowchart TD` instead (record the switch in the file itself).

## Visual convention (keep consistent in every new diagram)

- **Direction**: `TD` (top-down) for every `flowchart`.
- **Node shape**: `[Rectangle]` for a step; `{Diamond}` for a decision/branch; `((Circle))` for an actor/start-end event; `[[Subroutine]]` for a call to an external system outside the journey/feature itself.
- **Node IDs**: short (`A`, `B`, `C1`...), always with a descriptive label inside the shape.
- **Edge label**: whenever an edge depends on a condition, label the edge with the condition (`-->|"Account exists"|`).
- **Language**: every diagram in `docs/features/` is in business language — terms known to product/QA, with no real component/class/technology name. This applies to `sequence.md` too.
- **Size**: an unreadable diagram has already failed its purpose. `system-map.md` shows journeys and features as nodes — do not draw every step of every flow inside it; that detail lives in `<feature>/diagrams/flow.md`.

## Grounding rule — never invent a connection

Every edge between two features, two journeys, or two systems (in `sequence.md`) must come from something already written in `docs/features/` (`README.md`, `user-story.md`, `rules.md`, `permissions.md`, the per-area files) or in `docs/architecture/c4/<area>/architecture.md` / `docs/architecture/*.md` — never from assumption. If a connection looks obvious but is not written anywhere, **do not draw it** — flag it as a gap in the skill's output (see "Output" below).

## Step-by-step per target

### `system-map.md`

1. `Glob docs/features/*/overview.md` to list all existing journeys.
2. For each journey, read its `overview.md` (Objective + list of Features).
3. Build a `flowchart TD` with one `subgraph` per journey, one node per feature, and **edges between subgraphs** representing the real transition from one journey to another — grounded as per the "Grounding rule" above.

### `<journey>/diagrams/interactions.md`

1. Read the journey's own `overview.md` and the existing `system-map.md` (if any).
2. Build a `flowchart TD` with this journey highlighted and the neighboring journeys as simple nodes around it, with each edge labeled with the real reason for the dependency.
3. No real dependency → record that explicitly, do not invent one.

### `<journey>/diagrams/journey.md`

A `flowchart TD` showing the entry point of the journey and the branching between the features that make it up. Whenever a new feature is added to the journey, reopen it and insert the corresponding node/edge.

### `<feature>/diagrams/use-case.md`

1. Read the feature's `README.md` (Actors) and `permissions.md`.
2. Build a `flowchart TD` with one `((actor))` per role and one `[rectangle]` per capability/action the feature offers, linking each actor to the capabilities they actually use.

### `<feature>/diagrams/flow.md`

1. Read the text already written in this same file by `general-writing-user-story` (Main flow, `FA-xx`, `FE-xx` — it writes the text first, you add the Mermaid afterward, in the same file, without deleting its text).
2. Translate the step-by-step into nodes/decisions, a `flowchart TD`, inserted in the "## Diagram" section already present in the file.

### `<feature>/diagrams/sequence.md`

1. Read `diagrams/flow.md` and the feature's per-area files (only the applicable ones).
2. Build a `sequenceDiagram` with one participant per role actually involved (e.g. "User", "Backend", "Database", "External service — <which>") — generic role names, never a real technical name of a system/class/file.
3. Order the messages by the real order described in the business files.
4. If no information is exchanged between systems, use the "without interaction between systems" variant of the template.

### `<feature>/diagrams/states.md`

Create only if `rules.md`/`README.md` describe an entity/process with named states and its own transitions. Read those sources, build a `stateDiagram-v2`, and document in text any forbidden/irreversible transition.

### `<feature>/diagrams/journey.md`

1. Read the feature's `README.md` and `diagrams/flow.md`.
2. Build a Mermaid `journey` diagram with one `section` per step perceived by the user. If it does not fit well (few steps / more decision than sequence), use `flowchart TD` and record the switch in the file itself.

## Output

Return: the path of each file written/updated, and the list of any connection that **could not** be drawn for lack of grounding — so the caller can decide whether to ask the user or record it as a gap.
