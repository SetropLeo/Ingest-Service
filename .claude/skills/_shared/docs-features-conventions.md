# docs/features/ Conventions

Shared reference used by `docs-features-scaffold-journey`, `general-writing-user-story`, `docs-features-diagramming`, and by whoever writes the per-area specification/validation of a feature — all participants in the new-user-story flow. Single source of truth for structure, naming, and IDs — update it only here, never duplicate these values inside an individual skill.

## Why `docs/features/` exists

`docs/features/` is the **official source** of the product's journeys, stories, rules, scenarios, and permissions — not a GitHub issue. GitHub issues continue to exist for operational planning (owners, deadlines, day-to-day task execution status), but **the new-user-story creation flow does not create or update any issue** — the only artifact is the feature folder in `docs/features/` plus the pull request that brings it into the repository.

## Folder structure

```
docs/
└── features/
    ├── README.md                          ← journey catalog
    ├── system-map.md                      ← Mermaid diagram of the whole system (all journeys)
    └── <journey>/                         ← kebab-case, in English (e.g. "entrance")
        ├── overview.md                    ← business view of the journey
        ├── diagrams/                      ← every diagram of the journey lives here, nothing embedded in overview.md
        │   ├── journey.md                 ← Mermaid diagram: this journey's features, among themselves
        │   └── interactions.md            ← Mermaid diagram: this journey x the other journeys
        └── <feature>/                     ← kebab-case, in English (e.g. "access")
            ├── README.md                  ← entry point of the feature (summary, objective, scope, index)
            ├── user-story.md              ← narrative story (As a / I want / so that)
            ├── rules.md                   ← business rules
            ├── permissions.md             ← matrix of who can do what
            ├── analytics.md               ← analytics and monitoring events
            ├── dependencies.md            ← cross-area/cross-feature dependencies
            ├── scenarios.md               ← scenarios in Gherkin
            ├── <area-1>.md                ← one file per real area of the project (e.g. backend.md, infra.md)
            └── diagrams/                  ← every diagram of the feature lives here
                ├── use-case.md            ← who takes part, what each actor wants to do
                ├── flow.md                ← step by step (text) + Mermaid diagram of the flow
                ├── sequence.md            ← interaction between areas/systems, in non-technical language
                ├── states.md              ← only when the feature has relevant named states
                └── journey.md             ← experience perceived by the user (Mermaid `journey` or `flowchart`)
```

**Naming**: folder and file names are always in English, kebab-case (e.g. `entrance/access`); all **content and titles** inside the files are also in English.

**Name caution**: `<feature>/diagrams/journey.md` (the user's experience *inside this feature*) and `<journey>/diagrams/journey.md` (how the features of this *journey* relate *to each other*) are different files, in different folders, with different purposes — the full path always disambiguates, but never refer to "the journey.md diagram" without saying which folder.

## Diagrams (Mermaid) — always in `diagrams/`, never embedded in prose

Every diagram in `docs/features/` follows the skill `docs-features-diagramming` and lives in its own `diagrams/` folder — at the root of `docs/features/` (`system-map.md`), inside each journey (`<journey>/diagrams/`), and inside each feature (`<journey>/<feature>/diagrams/`). No other file embeds a Mermaid block directly — all of them only link into the corresponding `diagrams/` folder.

The full convention — the nine diagram files, which Mermaid type to use for each (`flowchart`/`sequenceDiagram`/`stateDiagram-v2`/`journey`), the visual notation, and the rule of never drawing a connection without grounding in text already written — is in [docs-features-diagramming/SKILL.md](../docs-features-diagramming/SKILL.md), not duplicated here.

## Responsibility of each file

| File | Responsibility | Who writes it (step of the flow) |
|---|---|---|
| `docs/features/README.md` | Journey catalog and their current status | `docs-features-scaffold-journey` |
| `docs/features/system-map.md` | Mermaid diagram of the whole system — how the journeys connect | `docs-features-diagramming` |
| `overview.md` | Business view of the journey (objective, audience, features, success indicators) | `docs-features-scaffold-journey` |
| `diagrams/journey.md` (journey) | Mermaid diagram of the complete journey, relationship between features | `docs-features-diagramming` |
| `diagrams/interactions.md` (journey) | Mermaid diagram: this journey x the other journeys of the product | `docs-features-diagramming` |
| `README.md` (feature) | Summary, objective, scope, actors, preconditions, expected result, documentation status, index | `general-writing-user-story` |
| `user-story.md` | Narrative story (As a / I want / so that), context, need, benefit, related stories | `general-writing-user-story` |
| `rules.md` | Business rules, constraints, messages | `general-writing-user-story` |
| `permissions.md` | Matrix of who (actor/role) can perform each action of the feature | `general-writing-user-story` |
| `analytics.md` | Analytics and monitoring events — name, moment, origin, properties, purpose, privacy | `general-writing-user-story` |
| `diagrams/flow.md` | Step by step (text: main, `FA-xx`, `FE-xx`) + Mermaid diagram of the flow — text from `general-writing-user-story`, diagram from `docs-features-diagramming`, in the same file | `general-writing-user-story` (text) + `docs-features-diagramming` (diagram) |
| `diagrams/use-case.md` | Mermaid use-case diagram of this feature — who takes part, what each actor wants | `docs-features-diagramming` |
| `diagrams/sequence.md` | Mermaid sequence diagram between areas/systems, non-technical language | `docs-features-diagramming` |
| `diagrams/states.md` | Mermaid state diagram — only when the feature has relevant named states | `docs-features-diagramming` |
| `diagrams/journey.md` (feature) | Mermaid diagram of the user's perceived experience in this feature | `docs-features-diagramming` |
| `<area>.md` (one per real area, e.g. `backend.md`/`infra.md`) | Expected behavior in that area, in business language | whoever implements that area |
| `dependencies.md` | Functionality/domains/external services needed, data, events produced/consumed, affected functionality, risks | whoever reviews cross-area contracts |
| `scenarios.md` | Gherkin scenarios (Given/When/Then) — acceptance condition and test path, also incorporating the former `FA-xx`/`FE-xx` as scenarios | whoever is responsible for QA/validation |

## Status (YAML frontmatter of `user-story.md`)

| Status | Meaning |
|---|---|
| `draft` | Story being drafted |
| `ready-for-development` | Ready for implementation |
| `in-development` | In development |
| `in-review` | In code and documentation review |
| `in-validation` | In acceptance or QA validation |
| `released` | Available in production |
| `deprecated` | Functionality discontinued |

In the complete flow, `general-writing-user-story` creates the file with `status: draft`; whoever does the final validation before the PR promotes it to `status: ready-for-development` — from then on, the implementation cycle (which already exists outside this flow) keeps advancing the status as the work evolves.

The frontmatter is the source of truth for the status, but it is not visible enough on its own (it appears as raw text at the top of the file on GitHub) — so `user-story.md` also repeats the current value right below the title, in a line `> **Current status:** \`<status>\` · last updated on \`<date>\``. Whoever updates `status` in the frontmatter **updates this line too**, always with the same value as the frontmatter — never let the two diverge.

## Progress table (the "Index" section of `README.md`)

`README.md` keeps a table — `Document | Responsible | Status` — giving visibility, at any time, of which documents already exist, which step owns each one, and what is still missing. `general-writing-user-story` creates the table with `README`, `Flow (user-story.md)`, `Rules`, `Permissions`, `Analytics` as `Done` (it writes those five itself) and the remaining rows as `Pending`.

Each step of the flow that writes a document in the feature folder **updates its own row to `Done` as part of the same step in which it writes the file** — never leave the table out of sync with the files that already exist in the folder.

The `Pending`/`Done` value of this table is about the **document having been written**, not about the feature being applicable to that area — an area file in the "not applicable" variant still marks its row as `Done`, because the work of deciding and recording that was done; the non-applicability is recorded inside the document itself, not in the table.

## ID conventions

| Element | Format | Example |
|---|---|---|
| Business rule (`rules.md`) | `<PREFIX>-Rxx` | `ACCESS-R01` |
| Alternative flow (`diagrams/flow.md`) | `FA-xx` | `FA-01` |
| Error flow (`diagrams/flow.md`) | `FE-xx` | `FE-01` |
| Scenario (`scenarios.md`) | `<PREFIX>-Sxx` | `ACCESS-S01` |

`<PREFIX>` is the feature slug in uppercase, without hyphens (e.g. feature `recover-password` → prefix `RECOVERPASSWORD`, or a short, obvious abbreviation if the slug is too long — decide once per feature and keep it consistent across all of its files). IDs are stable: do not renumber an ID already used in another file.

A scenario in `scenarios.md` that originates from an `FA-xx`/`FE-xx` in `diagrams/flow.md` references the source ID in the Gherkin scenario title itself (e.g. `Scenario ACCESS-S03 (from FE-02) — Wrong password`), to keep traceability between the visual flow and the test.

## Writing rules for the per-area files (`backend.md`, `infra.md`, or the real area names of the project)

These documents are written by whoever implements each area, but they are **not technical implementation documentation** — they must be understandable to Product, Customer Support, Management and QA, any non-technical person.

**They must:**
- Explain the expected behavior, not how it will be programmed.
- Describe responsibilities, results, constraints and error situations.
- Use terms known to the business and to the user.
- Relate each need to the flow (`diagrams/flow.md`), the rules (`rules.md`) and the scenarios (`scenarios.md`).
- State explicitly when the area needs no delivery for the feature.

**They must never contain, under any circumstances:**
- Code snippets or examples.
- Names of classes, functions, components or libraries.
- Names of implementation files or folders.
- Internal service addresses, database details, infrastructure commands.
- Language or technology choices.

Inadequate example: *"Create a function that sends a request to the authentication service and saves the token in local storage."*
Adequate example: *"When valid credentials are provided, the user's identity must be confirmed and the user must remain securely signed in."*

Whoever realizes they can only express a requirement by citing code/file/technology must reformulate it in terms of an observable business result — never relax the rule "just this once". The technical implementation survey itself (what needs to be coded) does not belong in `docs/features/` — it becomes a GitHub issue when implementation starts.

## Per-area business files always exist, even when not applicable

One file per real area of the project must always exist, to keep the structure predictable across features. When the area needs no change, the file uses the "not applicable" variant (see `templates/docs-features/backend.md` and equivalents) instead of simply not being created.

## General conventions

- Folder and file names in English, kebab-case. Content and titles in English.
- Relative links between files of the same feature/journey.
- Every Mermaid diagram lives in `diagrams/` (feature, journey, or the root of `docs/features/`) — never embedded in prose. See "Diagrams (Mermaid)" above.
- `README.md` is always the entry point of a feature — the other files link back to it.
- Flow steps numbered; alternative flows as `FA-01`, `FA-02`...; error flows as `FE-01`, `FE-02`....
