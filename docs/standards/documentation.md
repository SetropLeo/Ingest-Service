# Documentation Conventions

## 1. Writing

- English. File and folder names in kebab-case.
- Each fact lives in one place; others link to it.
- Order: what it is, how it works, limits. A table or list before a paragraph.
- Every recommendation names its why and its real drawback.
- A claim about a third-party tool is checked at its source before being written as fact; a measurement says on what it was taken.
- When a decision changes, search every mention of the old one and update the whole chain (ADRs excepted: see [decisions](../decisions/README.md#rules)).

## 2. Structure and references

- Architecture documents use numbered sections `## N. Title` and end with Open Items: concrete questions, never "TBD".
- After adding, removing or reordering a section, search for `<file>.md#` across the repository and fix every anchor and `§N`.

## 3. Diagrams

Mermaid, embedded in the `.md`, never ASCII or a bare image. Draw only connections that some document already states.

| Use | Type |
|---|---|
| Parts and flows | `flowchart TD`, with `[step]`, `{decision}`, `((actor or start))`, `[[external call]]` and labelled conditional edges |
| Messages over time | `sequenceDiagram` |
| States | `stateDiagram-v2` |
| Data model | `erDiagram` |

Mermaid's C4 diagrams are not used, as their support is experimental. Diagrams in `features/` use business language; diagrams in `architecture/` may use technical names.

## 4. Feature file

One file per feature in `docs/features/`, about 90 lines at most:

1. One "As / I want / so that" sentence.
2. **Scope:** what it does and does not.
3. **Rules:** table with stable IDs `<PREFIX>-Rxx`.
4. **Flow:** one diagram; alternatives `FA-xx` and errors `FE-xx` as short bullets; states, if any.
5. **Scenarios:** table `ID | Given and when | Then`, IDs `<PREFIX>-Sxx`, naming the flow they come from.
6. **Limits:** capacity, risks and what cannot be observed.

An ID is never renumbered or reused. ADRs follow [`_adr-template.md`](../decisions/_adr-template.md).

## 5. Open Items

- Should a check for broken links and Mermaid syntax run before a merge?
