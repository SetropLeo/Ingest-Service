# Documentation Conventions

> Human-readable version of the discipline that governs `docs/01-overview.md` and `docs/architecture/`. The agent-facing version (step-by-step research, renumbering check) is in [`.claude/skills/doc-area-architecture/SKILL.md`](../../.claude/skills/doc-area-architecture/SKILL.md) — this document does not repeat the procedure, it summarizes the convention itself so anyone on the team can understand it without reading agent instructions. For the convention specific to `docs/features/` (a different structure, without `§N`), see [feature-template.md](feature-template.md).

## 1. Language

Content in English (keep it consistent across all of `docs/`). Folder/file names in English, kebab-case — see [naming-conventions.md](naming-conventions.md).

## 2. Structure

- Numbered sections `## N. Title`, sequential, no gaps.
- A new architecture document (an area or `docs/architecture/`) opens with a quote (blockquote) linking back to the document it depends on (`../01-overview.md`, or the related area document).
- The last section of every architecture/domain document is always `## N. Open Items`.
- An ADR follows [`_adr-template.md`](../decisions/_adr-template.md): Context, Alternatives Considered (one `Option | For | Against` table), Decision, Consequences, Open Items. An accepted ADR with another shape stays as written, because accepted ADRs are not edited.
- `docs/features/`, `docs/roadmap/` and `docs/research/` follow their own `README.md`. A practice guide is cross-referenced by file name and heading, and ends its `README.md` with "Open Items".

## 3. Cross-Reference

- References to another section use the anchor `§N`: `[file.md §4](../architecture/c4/<area>/architecture.md#4-...)`. The slug is the heading text in lowercase, spaces→hyphens, accents handled the way GitHub handles anchors.
- **After inserting, removing or reordering a `##` section**: confirm that the numbering is still sequential in the edited file, search for every external reference (`grep -rn '<file>.md#'` across the whole `docs/` folder) and fix each one, and recheck every internal `§N` reference inside the file itself. This is the most common mistake in this kind of documentation — do not skip this step.

## 4. "Open Items"

A living list of open questions, formulated as a concrete decision to make — never a vague "TBD". Real example: not "TBD: push notifications", but "Failed-message reprocessing strategy: mechanism to be defined; simple retry is X, dead-letter queue is Y." When the decision is made, the item is removed or resolved in the text itself — it never stays stale.

## 5. Honest Trade-off

Every recommendation of a tool/pattern comes with a line on why **and** the real drawback (e.g. "tool X is no longer actively maintained", "approach Y is a black box, less stable than alternative Z"). Never write marketing text for a technology — not even for the chosen one.

## 6. Grounding

Every external/factual claim (library capability, behavior of a third-party service, market data, real content of a reference repository) is verified — web search / reading official documentation / inspecting the repository — before being written as fact. If it cannot be verified, record it as an assumption under "Open Items", never present it as resolved.

## 7. Tables and Diagrams

- Use a table instead of running text whenever comparing more than two options on more than one dimension, or mapping responsibilities between layers/tools.
- Every diagram in Mermaid, embedded in the `.md` itself — never ASCII. See [diagram-conventions.md](diagram-conventions.md) for the diagram type per level and the visual notation.

## 8. Tracking a Reversed Decision

ADRs are the exception: an accepted ADR is never edited, and a change is recorded in a new ADR that links to the old one ([decisions/README.md](../decisions/README.md#accepted-adrs-are-not-edited)). For everything else, when a previous decision changes, do not correct only the first mention — search (grep) for every place where the old term was referenced, justified, or used as a basis by another decision (including in another area/architecture document) and update the whole chain in the same pass (not the ADRs, see above). If the change is structural enough to deserve formal history, open an ADR in [`../decisions/`](../decisions/README.md) instead of silently editing.

## 9. Open Items

- **Consistency between the documents in `docs/architecture/`** (cross-area view vs. the deep `architecture.md` of each area) — there is no automated consistency check between them by default, only the discipline of always linking to the exact section that supports a claim (and the skill `auditing-agents-and-skills-vs-docs`, which audits broken/outdated references). `To be defined` if an additional mechanism (e.g. broken-link lint) should be adopted.
