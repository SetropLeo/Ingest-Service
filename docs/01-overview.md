# Overview — Ingest Service

> Living document. Entry point of the documentation — see [README.md](README.md) for the full navigation map.

## 1. Purpose

{{One to three sentences: what the product is, for whom, and the real problem it solves. Support it with one sentence on why this matters — avoid marketing text.}}

## 2. Areas/Modules

{{List each real area/module of the product (e.g.: Backend, Infrastructure — names and count are specific to this project). For each one, a sentence on what it is and a link to `architecture/c4/<area>/architecture.md`.}}

| Area | Responsibility | Document |
|---|---|---|
| {{Area 1}} | {{one-line summary}} | [architecture/c4/{{area-1}}/architecture.md](architecture/c4/{{area-1}}/architecture.md) |

## 3. Roles and Permissions

{{Who uses the product (user types/roles) and what each one can do, at a high level — the fine detail (full matrix) goes into `architecture/security/permissions-matrix.md`, if the project has that folder.}}

## 4. Timeline

{{Relevant milestones — when it started, important structural decisions, current state. Only enough to orient someone reading for the first time; details stay in the ADRs (`decisions/`).}}

## 5. Relationship Between Areas

{{Mermaid `flowchart TD` diagram showing how the areas communicate (e.g.: API Client → Backend → Database). See `standards/diagram-conventions.md` for the visual convention.}}

```mermaid
flowchart TD
    A[Area 1] --> B[Area 2]
```

## 6. Next Documents

{{List of what still needs to be written/reviewed, with a link to where it should go once written.}}

## 7. Open Items

- {{Concrete question still unanswered, formulated as a decision to make — never a vague "TBD". Expected format example: "Failed-message reprocessing strategy: mechanism to be defined; simple retry is X, dead-letter queue is Y."}}
