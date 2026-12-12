# Area: {{Area Name}}

> Template for the deep architecture of an area/module. Copy this folder (`_example-area/`) to `c4/<real-area-name>/`, fill in the placeholders, and delete the example once every real area has its own document. See [`../../../01-overview.md`](../../../01-overview.md) and the skill [`doc-area-architecture`](../../../../.claude/skills/doc-area-architecture/SKILL.md) for the full writing/updating procedure.

## 1. Purpose and Scope

{{What this area does, why it exists, and what is explicitly not its responsibility (boundary with other areas).}}

## 2. Technology Stack

{{Language, framework, main libraries — with the reason for each choice and its real trade-off, not just the list.}}

## 3. Modules / Internal Organization

{{How this area's code is split internally (modules, layers, bounded contexts) — the "C3" level of C4.}}

## 4. Persistence and Data

{{If applicable: database, cache, how the schema is versioned.}}

## 5. Communication with Other Areas

{{How this area talks to the others — API, event, queue. Dependency table from/to other areas.}}

## 6. Security

{{Authentication, authorization, sensitive data handled by this area.}}

## 7. Testing

{{Testing strategy for this area — pyramid, tool, coverage target if any.}}

## 8. Deploy and Environments

{{How this area is built and published, in which environments.}}

## N. Open Items

- {{Concrete question still unanswered about this area, formulated as a decision to make.}}

## N+1. Component Summary (C4 Level 3)

{{Only if this area came from a merge with a separate C3/components document — otherwise delete this section. A short table: Component | Responsibility | Depends on.}}
