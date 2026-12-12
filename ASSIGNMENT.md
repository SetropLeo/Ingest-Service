# Assignment Brief — Ingest Service

> What was asked, and what we understood from it. §1 and §2 reproduce the source material; everything from §3 onwards is our analysis. The design itself is not described here: it belongs in [docs/](docs/README.md) and in the [README](README.md).

| Section | Content |
|---|---|
| [§1](#1-interviewers-message) – [§2](#2-assignment-document) | Source material, as received |
| [§3](#3-how-to-read-the-analysis) – [§4](#4-summary) | Source notation and summary |
| [§5](#5-explicit-requirements) | What is literally asked for |
| [§6](#6-what-the-operating-conditions-imply) | Problems created by the operating conditions |
| [§7](#7-ambiguities-and-proposed-answers) | What is left unspecified, and our proposed answer |
| [§8](#8-how-the-evaluation-shapes-the-work) – [§9](#9-proposed-scope) | Evaluation criteria and the scope that follows |
| [§10](#10-open-items) | Decisions still to be made |

## 1. Interviewer's message

> The assignment is attached. It is a small ingest service on NestJS + MongoDB that accepts patient events over HTTP, processes them and stores the results. The document describes the business side: what the service is for and the conditions it will run under. How to build it is your decision.
>
> A few notes before you start:
>
> - Please read section 3 carefully. It is not a feature list. It describes the reality the service lives in, and the design choices follow from it.
> - If something looks unspecified, that is intentional. Decide yourself and write down the reasoning in the README. We are as interested in your reasoning as in the running service.
> - Plan for roughly 4 to 8 hours. A smaller solution you can fully justify is a better result than a large unfinished one. We read the repository, not just the output.
>
> When you are done, send us a link to a Git repository. The next step after that is a one hour technical session with one of our developers: we go through your code together, and we also cover general technical questions on NestJS, Next.js and Node.

## 2. Assignment document

Text as received; only line breaks and list/table formatting were adjusted.

> **Ingest Service — Test Assignment**
> Backend · NestJS + MongoDB · business requirements
>
> **1. Context**
>
> We receive patient events from external systems — EHRs, monitoring devices, partner integrations. The ingest service is the entry point for that traffic: it accepts events, processes them, and stores the result so that the rest of the platform can rely on it.
>
> Your task is to build that service. Use NestJS (TypeScript) and MongoDB; everything else is your call.
>
> **2. What the service must do**
>
> Accept events over HTTP, process each one, and persist the outcome in a single MongoDB collection.
>
> ```
> POST /events
> {
>   "patientId": "string",
>   "type": "string",
>   "data": { ... },
>   "ts": "ISO8601"
> }
> ```
>
> Processing a single event takes about 5 seconds — it calls a slow external system. For this assignment, simulate that delay; the processing logic itself is irrelevant, only the timing is real.
>
> **3. Operating conditions**
>
> These are facts about the environment the service will live in, not a list of features. Decide yourself what they imply for your design.
>
> - Traffic reaches 1000 events per minute and stays there for hours. This is today's volume, not a ceiling — the business expects it to grow.
> - Senders are third-party systems we do not control. They time out, they retry, and they can send us the same event more than once. Nothing guarantees that events reach us in the order they were created.
> - For one patient, events describe a state that changes over time. The end result depends on the sequence in which that patient's events are applied.
> - This is clinical data: an event may never be silently lost, and it may never be counted twice.
> - The service runs 24/7 on infrastructure that restarts, deploys and kills processes at arbitrary moments, including in the middle of work.
> - A sender must get an answer immediately; it will not wait for us to finish processing.
>
> **4. What we expect from you**
>
> - Code you would be comfortable putting into production and handing over to a teammate. We read the repository, not just the results.
> - A working service that holds up under the conditions in section 3 — and a way for us to see that it does.
> - A README with your architecture, the reasoning behind each significant decision, the trade-offs you accepted, and what you would do differently with more time.
> - It runs locally in a couple of commands.
> - Tests that cover the parts you consider risky.
>
> Part of the exercise is working out which problems section 3 creates and how far to go with each one. We deliberately do not list them, and we do not expect every one of them to be solved — we expect you to have noticed them and to be able to explain your choices.
>
> **5. How we evaluate**
>
> | What | What we look at |
> |---|---|
> | Code quality & structure — the heaviest criterion | Clean code with a modest feature set scores higher than a complete solution we struggle to read. |
> | Problem awareness | Which risks in section 3 you spotted, and whether the design answers them. |
> | Reasoning | Whether you can defend your decisions and name their downsides — in the README and in the follow-up call. |
>
> Not evaluated: UI, authentication, real clinical logic, CI/CD, infrastructure beyond running it locally.
>
> Suggested effort: 4–8 hours. A smaller solution you can fully justify beats a large unfinished one. Deliver a Git repository with a readable commit history.

## 3. How to read the analysis

Every statement below carries its origin:

| Tag | Origin |
|---|---|
| **[Message]** | The interviewer's message ([§1](#1-interviewers-message)) |
| **[Doc 1]** … **[Doc 5]** | Section of the assignment document ([§2](#2-assignment-document)) |
| **[Inference]** | Our own conclusion; not stated in either source |

## 4. Summary

- **The visible task is small:** receive an event, wait about 5 seconds, store the outcome. [Doc 2]
- **The real task is reliability:** durable acceptance, deduplication, per-patient ordering and crash recovery. These follow from the operating conditions, which are where the design is meant to come from. [Message, Doc 3; Inference]
- **Reasoning is a deliverable, not a by-product:** decisions, trade-offs and downsides are evaluated in the README and in the call. [Message, Doc 4, Doc 5]
- **Small and justified beats large and unfinished.** [Message, Doc 5]

## 5. Explicit requirements

| Requirement | Source |
|---|---|
| NestJS (TypeScript) and MongoDB; everything else is free | [Doc 1] |
| `POST /events` accepting `patientId`, `type`, `data`, `ts` | [Doc 2] |
| Simulated processing of about 5 seconds per event | [Doc 2] |
| Outcome persisted in a single MongoDB collection | [Doc 2] |
| The sender is answered immediately, before processing finishes | [Doc 3] |
| A way for the reviewers to see that the service holds up | [Doc 4] |
| README: architecture, reasoning, trade-offs, what we would do with more time | [Doc 4] |
| Runs locally in a couple of commands | [Doc 4] |
| Tests for the risky parts | [Doc 4] |
| Git repository with a readable commit history | [Doc 5] |

**Not evaluated:** UI, authentication, real clinical logic, CI/CD, infrastructure beyond running locally. [Doc 5]

## 6. What the operating conditions imply

Each topic starts from a fact in [Doc 3]. The implications are [Inference].

### 6.1 Throughput

**Fact:** 1000 events per minute, sustained for hours, expected to grow. [Doc 3] Each takes about 5 seconds. [Doc 2]

- **Required concurrency:** 1000/min is about 16.7/s; at 5 s each, about **84 events are in progress at any moment** just to keep up. One event at a time handles 12/min.
- **Headroom for recovery:** capacity must exceed the arrival rate, or a backlog never drains. After a 10-minute stop (10,000 events), 100 concurrent slots need about 50 minutes to catch up; 200 need about 7.
- **More than one instance:** growth means scaling out, so coordination cannot rely on in-memory locks.
- **Data volume:** about 1.44 million events per day. Indexes matter now; retention matters later.

### 6.2 Duplicates

**Fact:** senders time out, retry and can send the same event more than once; an event may never be counted twice. [Doc 3]

- **The payload has no event identifier** [Doc 2], so we must define what "the same event" means ([§7](#7-ambiguities-and-proposed-answers)).
- **Uniqueness must be enforced by the database.** Checking first and inserting afterwards fails when two copies arrive at the same time.
- **A duplicate is a success for the sender.** Returning an error would only trigger more retries.

### 6.3 Ordering

**Fact:** arrival order is not guaranteed, and the result for a patient depends on the sequence in which events are applied. [Doc 3]

- **The reference order is `ts`,** not arrival.
- **One patient in series, different patients in parallel.** This must hold across instances, including while an old and a new version overlap during a deploy.
- **Late events have no perfect solution.** An event can arrive after a newer one was already processed; we can only choose a policy and make the case visible.
- **Serial processing has a ceiling:** 5 s per event limits a patient to **12 events per minute**. A monitoring device sending faster builds a backlog that extra workers cannot fix.

### 6.4 No silent loss

**Fact:** clinical data may never be silently lost. [Doc 3]

- **Acknowledge only after a durable write.** If the database is unavailable, return an error so that the sender retries.
- **"Silently" is the key word.** An event may fail permanently, but it must stay stored, visible and recoverable.
- **Rejected input must be explicit.** Invalid events get a clear error; fields are never dropped without notice.

### 6.5 Crashes and restarts

**Fact:** processes are killed at arbitrary moments, including in the middle of work. [Doc 3]

- **No accepted event may exist only in memory.**
- **Abandoned work must be recovered:** an event in progress is held for a limited time (a lease), after which another worker can take it.
- **A stalled worker must not overwrite the result** of the one that replaced it.
- **Graceful shutdown helps but is not enough,** because it does not run when a process is killed abruptly.
- **The external call cannot be exactly-once.** A crash after the call and before saving the outcome causes it to be repeated. What is achievable is at-least-once execution with an outcome recorded once.

### 6.6 Immediate answer

**Fact:** the sender will not wait for processing. [Doc 3]

- **Accepting and processing are separate steps,** connected by something durable.
- **The sender never learns the outcome from the response,** so failures must be visible on our side.

## 7. Ambiguities and proposed answers

Unspecified points are intentional, to be decided and justified by us. [Message] The answers below are **proposals** [Inference], not yet accepted decisions.

| Question | Proposed answer | Accepted downside |
|---|---|---|
| What makes two events the same? | Hash of `patientId`, `type`, `ts` and normalized `data` | A retry with a changed `ts` is seen as new; two genuine events with identical content are merged, so duplicates must be counted and visible |
| Does "single collection" cover only the outcome, or everything? | Everything: one document per event, from acceptance to outcome | Queue and history share the same indexes and growth |
| Where does the queue live? | In MongoDB, in that same document. One insert accepts, deduplicates and enqueues | Polling and less throughput than a dedicated broker; a separate broker would mean two writes and a loss window between them |
| How is one-at-a-time per patient guaranteed? | By the database: a unique partial index allowing one `processing` event per patient | Workers compete for events and must handle conflicts |
| What happens to late events? | Wait a short window before processing; if one arrives later still, process it and mark it as out of order | Added latency; very late events are visible, not corrected |
| What if two events share the same `ts`? | Fixed tie-break, so the order is always reproducible | The tie-break carries no clinical meaning |
| What happens after repeated failures? | Retry with increasing delay, then mark as `failed` and pause that patient until someone acts | One bad event stops one patient; skipping it could produce a wrong state |
| Can the sender's `ts` be trusted? | Yes, it is the only ordering information available | Wrong sender clocks produce wrong order |
| What may be logged? | Never `data` or `patientId` | Harder debugging; use the internal event id |

## 8. How the evaluation shapes the work

- **Readability comes first.** Code quality is the heaviest criterion, above completeness. [Doc 5] Extra components must earn their place. [Inference]
- **Noticing counts even without solving.** Not every problem has to be solved, but each should be recognised and explained. [Doc 4] The README should therefore list known problems left out, and why. [Inference]
- **Proof is part of the delivery.** Reviewers need a way to see the service holding up. [Doc 4] A load run with duplicates, disorder and a worker killed midway, followed by an automatic check, would show it. [Inference]
- **The commit history is read too.** [Doc 5] Small commits that tell the story of the build. [Inference]
- **Every choice must be defensible in person.** The follow-up session goes through the code. [Message]

## 9. Proposed scope

All of it is [Inference], sized for the suggested 4–8 hours. [Message, Doc 5]

**Build**

- Ingestion: validation, deduplication, immediate answer after a durable write
- Processing: configurable concurrency, series per patient, lease and recovery
- Failure handling: retries, visible `failed` state, graceful shutdown
- Status endpoint: pending, failed and age of the oldest waiting event
- Local environment and the load-and-verify script
- Tests against a real MongoDB: simultaneous duplicates, order per patient, crash recovery, stalled worker

**Describe in the README only**

- Grouping events for very active patients
- Sharding, data retention and a dedicated message broker
- Distributed tracing and alerting

## 10. Open Items

Decisions that shape the design and are still to be confirmed:

- **Queue:** MongoDB as the queue is simpler and avoids double writes; a dedicated broker scales further but adds a component and a loss window.
- **Late events:** size of the waiting window; a longer one corrects more disorder, a shorter one adds less latency.
- **Permanent failure:** pausing the patient protects the sequence; continuing protects availability.
- **Claiming events with a large backlog:** to be measured; picking the next event must stay fast when many waiting events belong to patients already in progress.
