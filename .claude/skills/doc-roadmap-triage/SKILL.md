---
name: doc-roadmap-triage
description: Process used by the docs-architect agent to triage the free ideas in docs/roadmap/ — analyze each idea not yet formalized, decide the implementation priority among them, decide whether each one becomes direct architecture documentation or a complete user story (the docs/features/ flow), write/expand the corresponding documentation, and update docs/roadmap/priorities.md with the order and the status. It does not open any issue — it prepares the content (title, type, body) and returns a plan for whoever manages the work to carry out by hand. Use it whenever the user asks to "analyze/organize/prioritize the roadmap", "review the ideas in docs/roadmap", or equivalent.
---

# Triaging the Roadmap of Free Ideas

## 1. Scope and limit

This skill is run by the documentation agent (`docs-architect`), over `docs/roadmap/`. It decides priority and writes documentation. It **never** creates or updates a GitHub issue (the repository has no task tracker integration: someone opens the issue by hand) and it **never** starts an implementation. At the end, it returns a plan so that whoever invoked you can carry out the issue or complete-user-story steps.

## 2. Survey what exists

1. Read `docs/roadmap/priorities.md` in full, if it exists (it is created with the first idea). The table shows what has already been triaged (`Status` other than `Idea`) and what is still pending.
2. List every `.md` in `docs/roadmap/` (except `README.md` and `priorities.md`) and read in full each one whose `Status` in the table is `Idea` or `Under analysis` — those are the candidates of this round. An idea already `Documented`, `Issue open` or beyond does not need to be reread, unless the user asks for an explicit reanalysis.
3. A `.md` file present in the folder but absent from the table is a new idea that has no row yet — treat it as an implicit `Status = Idea`.

## 3. Decide relative priority

No fixed formula — grounded judgment, never arbitrary. For each pending idea, consider:

- **Leverage**: how much it reuses capability or data that already exists (grep the code and the documentation) vs. how much it requires a new concept.
- **Dependency between ideas**: if idea B only makes sense after A (e.g. it depends on the same data or route that A introduces), A comes before B.
- **Open product risk or decision**: an idea with an unresolved product question tends to come after ideas without that dependency, unless the user signals explicit urgency.
- **Consistency with the product's purpose** (`docs/01-overview.md`): prioritize what supports the central objective over what is lateral to it.

If the order between two ideas is genuinely ambiguous (neither leverage nor dependency settles it), ask the user via `AskUserQuestion` instead of deciding alone — roadmap prioritization is a product decision, not only a technical one.

## 4. Decide where each idea is documented

| The idea is... | Destination |
|---|---|
| An extension or adjustment of something that **already exists** in the product (flow, route, rule) | You write or expand the right document yourself — `docs/architecture/c4/<area>/architecture.md` (skill `doc-area-architecture`) or the practice guide (skill `doc-practice-guide`). |
| A **new end-to-end capability**, with no equivalent flow or route today | You **do not write** in `docs/features/` — it is outside your scope (see the agent `docs-architect`). Record in the final plan that this idea must follow the complete user-story flow instead of becoming a simple issue. |

In case of genuine doubt between the two, ask the user — the wrong choice sends a simple idea to the heavy flow, or a new capability to a flow that is too light.

When writing or expanding documentation (first row of the table), follow the normal discipline of `doc-area-architecture`/`doc-practice-guide` (numbered sections, `§N`, honest trade-off, renumbering check) — the only difference here is the origin of the request (a loose idea in `docs/roadmap/`, not a direct request of the user in the conversation).

## 5. Prepare the issue content (without opening it)

For each idea routed to the first row of the table in §4 (not a complete user story), assemble:

- Type: the category of [pr-conventions.md](../_shared/pr-conventions.md) — `feature` for a new capability, `improvement` for an adjustment of something that already exists.
- A short title, prefixed by the affected area when the text does not make it obvious.
- A body in business-first, technical-after order, with at least a summary and a way to verify the result — reuse what you already wrote in the documentation of §4 instead of rewriting it from scratch.

For an idea routed to the complete user-story flow, prepare no issue content — that flow does not use a GitHub issue as its main artifact (the feature documentation pull request is the artifact).

## 6. Update `docs/roadmap/priorities.md`

Create the file if it does not exist yet, with the columns `Idea | Order | Status | Summary | Issue` (see [`docs/roadmap/README.md`](../../../docs/roadmap/README.md#2-how-to-add-an-idea)). For each idea triaged in this round: fill in `Order` (position relative to the ideas that already have one — you may reorder existing ideas if the new analysis changes their relative priority, stating in your final report what changed and why), `Status = Documented`, and a one-line `Summary`. An idea routed to the complete user-story flow gets `Status = Documented` with a note "→ complete user story (suggested journey/feature)" in the `Issue` cell, since it will not get an issue link through this flow.

## 7. Return the plan — do not carry out the rest

At the end, return to whoever invoked you (never open the issue or start the implementation yourself):

1. The updated priority table (or an objective summary of it).
2. Per idea ready to become an issue: the content of §5, ready for someone to open the issue by hand.
3. Per idea routed to the complete user-story flow: say so explicitly, with the suggested journey/feature.
4. A reminder: implementation only starts after the issue is open (or, for a complete user story, after the feature documentation pull request) — see [`docs/roadmap/README.md §3`](../../../docs/roadmap/README.md#3-flow-until-it-becomes-real-work).
