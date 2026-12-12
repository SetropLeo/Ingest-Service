---
name: doc-area-architecture
description: Process for creating a new architecture document for an area or updating an existing one in docs/, following the documentation conventions already established (numbered sections, §N cross-references, tracking of "Open Items", honest trade-offs, claims grounded in research). Use whenever you are going to write or substantially review docs/01-overview.md or any `docs/architecture/c4/<area>/architecture.md` — the deep architecture per area.
---

# Writing or updating an area document

## 1. Load the context first

Read `docs/01-overview.md` in full. If the document you are about to edit already exists, read it in full too. If your change may affect another area (well-designed areas usually reference each other), also read the related `docs/architecture/c4/<area>/architecture.md` files. Never write from memory of a previous conversation; the files on disk are the truth.

## 2. Research before asserting

If the task involves a specific technology, an external service, or a third-party repository, verify the claims before writing them:

- A GitHub repository referenced as the source of truth (e.g. an existing reference implementation) → use `gh api repos/<org>/<repo>/...` via Bash, or clone/inspect it as needed. Do not guess what a repository contains.
- A question about a SaaS/tool capability (e.g. "does provider X support Y?") → `WebSearch` and then `WebFetch` on the official source (release notes, official documentation). Cite the finding; do not paraphrase from training memory something that may have changed.
- A market/statistical claim relevant to a product decision → `WebSearch` for current data, and cite the source.

If you cannot verify something and it matters, write it under "Open Items" as an assumption to confirm — do not present it as resolved.

## 3. Structure

- New area document: open with `# Area: <Name>`, then a blockquote linking back to `../../../01-overview.md` (three levels above `docs/architecture/c4/<area>/`) and to any area document it is strongly coupled with.
- Number every `##` section sequentially, starting from 1. The "Open Items" section is always the last section of *business/decision* content in the document. Accepted exception: a document that absorbed an old C3 component summary may have an extra section `## N+1. Component Summary (C4 Level 3)` after "Open Items". When adding new decision/architecture content, insert it **before** "Open Items" (renumbering "Open Items" and any component section below it); never insert after "Component Summary" — it must remain the last section of the file.
- Use `§N` when referring to a section, either within the same file or as `[file.md §N](file.md#n-slug)` for another file. The slug is the heading text, in lowercase, spaces→hyphens, with accented/special characters handled the way GitHub-flavored markdown handles anchors.
- Prefer a table over running text whenever comparing more than two options on more than one dimension, or mapping responsibilities between layers/tools.

## 4. Writing style

- English, consistent across all of `docs/`.
- State a recommendation, a line on the *why*, and the real trade-off/drawback — always. A decision with no declared drawback reads as marketing, not engineering judgment.
- When the user makes a decision, do not just record it — trace what it affects elsewhere (this document and others) and update everything in the same pass. Grep related terms across all of `docs/` before considering the edit finished.
- "Open Items" must be formulated as a concrete question with enough context to answer later without re-deriving the history (not "TBD: push notifications", but "Failed-message reprocessing strategy: mechanism to be defined; simple retry is X, dead-letter queue is Y").

## 5. Before finishing: the renumbering check

If you inserted, removed, or reordered any `##` section:

1. `grep -n '^## '` in the file you edited — confirm the sections are sequential, with no gaps or duplicates.
2. `grep -rn 'architecture/c4/<area>/architecture\.md#'` (replace `<area>` with the real area) across the whole `docs/` folder **and across all of `.claude/`** (other skills and documents may cite these files as operational instructions, not only as reading material) — every external reference to a section anchor of the file you changed must be updated to its (possibly new) number and slug.
3. `grep -n '§[0-9]'` inside the file you edited — confirm every internal cross-reference still points to the right section after renumbering.

Skipping this step is the most common way this kind of documentation breaks. Do not skip it.

## 6. Keep the index up to date

If you created a new area document, or fully resolved the "Open Items" list of an area so that it is ready for the next phase, update the index in `docs/01-overview.md` (the "Next Documents" section) to reflect that.
