# Practice Guide — Backend

> "How do I write this code today": layout, style, persistence, errors and tests. It is **not** where architecture decisions live: those are in [`../architecture.md`](../architecture.md). If this guide ever contradicts `../architecture.md`, the architecture document wins and this guide is corrected, never the other way around.

## Where this content comes from

A review of this repository's own code (`src/`, `.oxlintrc.json`, `package.json`, `tsconfig.json`). No external source was mined and nothing was reused from another guide, because there is none. It describes what the code does; where the code does not keep a convention, the file says so.

## Route map

| I am going to... | Read... |
|---|---|
| Add a file, a folder or a module, or import something | [01-layout-and-boundaries.md](01-layout-and-boundaries.md) |
| Write or name a function, a comment or a setting | [02-code-style.md](02-code-style.md) |
| Read or write the database | [03-persistence.md](03-persistence.md) |
| Handle an error, answer a request or log something | [04-errors-and-logging.md](04-errors-and-logging.md) |
| Write a test | [05-testing.md](05-testing.md) |

## Files

1. [01-layout-and-boundaries.md](01-layout-and-boundaries.md): where code goes and what may import what.
2. [02-code-style.md](02-code-style.md): readable steps, naming, comments, configuration.
3. [03-persistence.md](03-persistence.md): the storage folder and atomic updates.
4. [04-errors-and-logging.md](04-errors-and-logging.md): HTTP errors, background errors, what never reaches a log.
5. [05-testing.md](05-testing.md): which kind of test, and how each is set up.

## Open Items

- Should TSDoc be required on private helpers and route handlers too, or does the rule cover exported functions and public methods only? Today they mostly have none ([02-code-style.md](02-code-style.md)).
- Should a database failure on the operations routes be handled like on the event routes ([04-errors-and-logging.md](04-errors-and-logging.md))?
