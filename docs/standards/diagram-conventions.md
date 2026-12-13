# Diagram Conventions

> Human-readable summary of the convention used by the skill [`docs-features-diagramming`](../../.claude/skills/docs-features-diagramming/SKILL.md) in `docs/features/`, extended here to also apply to `docs/architecture/` — same spirit (Mermaid, C4-like level, business language), applied at a different level of abstraction (cross-area instead of per feature).

## 1. Non-Negotiable Rule

Every diagram in the project is **Mermaid**, embedded in the `.md` file itself — never ASCII, never an exported image without the versioned source alongside it.

## 2. Level and Diagram Type

Inspired by the [C4 model](https://c4model.com/introduction) (Context → Container → Component), each level answers one question and uses a specific Mermaid type:

| Level | Where it lives | Mermaid type | Question it answers |
|---|---|---|---|
| System context | `docs/architecture/c4/c1-system-context.md` | `flowchart TD` | Who/what interacts with the product from outside? |
| Containers | `docs/architecture/c4/c2-containers.md` | `flowchart TD` | Which parts make up the system and how do they communicate? |
| Whole-system map | `docs/features/system-map.md` | `flowchart TD` with a `subgraph` per journey | How do all the journeys connect? |
| Journey interaction | `<journey>/diagrams/interactions.md` | `flowchart TD` | How does this journey depend on others? |
| Features of a journey | `<journey>/diagrams/journey.md` | `flowchart TD` | How do the features of a journey relate to each other? |
| Use case (feature) | `<feature>/diagrams/use-case.md` | `flowchart TD` | Who takes part in this feature, what does each actor want? |
| Feature flow | `<feature>/diagrams/flow.md` | `flowchart TD` | Step by step (main, alternative, error)? |
| Sequence | `<feature>/diagrams/sequence.md` | `sequenceDiagram` | Which messages are exchanged, in what order, between systems? |
| States | `<feature>/diagrams/states.md` | `stateDiagram-v2` | What is possible from a named state? Only when a real named state exists. |
| Perceived experience | `<feature>/diagrams/journey.md` | `journey` (or `flowchart TD` if it does not fit) | How does the user perceive the steps? |
| Data model | `docs/architecture/data/conceptual-model.md` | `erDiagram` or `flowchart TD` (when no field is confirmed) | Which entities exist and how do they relate? |

An architecture document may also embed a `sequenceDiagram` or a `stateDiagram-v2` inside the section it illustrates, with the same meaning as in the table.

## 3. Why Each Type

`flowchart` covers linear/branching processes (decision → action). `sequenceDiagram` covers ordered messages over time between actors/systems. `stateDiagram-v2` covers a state machine — what is possible from a state, not the step-by-step path to it. `journey` covers a person's subjective experience across steps. `erDiagram` covers entities and relationships, when the fields are confirmed enough not to invent attributes.

**Mermaid's native C4 extension (`C4Context`, `C4Container`) is deliberately not used**: its support is experimental and GitHub's renderer does not support that extension — it does not render in Markdown viewed on GitHub. A `flowchart` organized in the visual spirit of C4 is the safe choice.

## 4. Visual Notation

- **Direction**: `TD` (top-down) for every `flowchart`.
- **Node shape**: `[Rectangle]` for a step; `{Diamond}` for a decision/branch; `((Circle))` for an actor/start-end event; `[[Subroutine]]` for a call to an external system.
- **Edge label**: whenever an edge depends on a condition, label it with the condition (`-->|"Account exists"|`).
- **Size**: an unreadable diagram has already failed its purpose — the higher level (e.g. the system map) shows only the nodes of that level, without detailing each internal step (that lives in the corresponding lower level).

## 5. Language — Depends on the Level

- Diagrams in `docs/features/` (any of them): always in business language — terms known to product/QA, never a real component/class/technology name.
- Diagrams in `docs/architecture/`: may use the real technical name of a container/technology — it is the architecture-facing level, not pure business.

## 6. Grounding Rule

Every edge between two nodes — two features, two journeys, two systems, two containers — must come from something already written in some document (`docs/features/`, `docs/architecture/`). Never draw a connection on assumption, even if it seems obvious — if it is not written anywhere, record it as a gap instead of drawing it.

## 7. Open Items

- No automated lint validates by default that an embedded Mermaid diagram is syntactically valid before merge — it depends on human review / rendering CI, if ever adopted. `To be defined`.
