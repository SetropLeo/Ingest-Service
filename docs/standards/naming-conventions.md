# Naming Conventions

> Covers the naming of **documentation** (folders/files in `docs/`). Naming of **code** (file/type/constant) is the responsibility of each practice guide per area — linked in §3, not repeated here.

## 1. Documentation Folder and File

- **Documentation folder and file names are always in English, kebab-case** (e.g. `entrance/access`; `use-case-map.md`).
- **Content and titles inside the file are in English** — the only exception is proper names (e.g. a tool name, an RBAC role).
- The same convention applies to the whole taxonomy of `docs/` — it is not exclusive to `docs/features/`, where the convention originated.

## 2. IDs Inside a Document

See [feature-template.md §3](feature-template.md#3-id-convention) for the format used in `docs/features/` (`<PREFIX>-Rxx`, `FA-xx`/`FE-xx`, `<PREFIX>-Sxx`). General rule: every ID is stable — never renumbered after being cited in another file, even if the original item is removed.

## 3. Code Naming (per area — not duplicated here)

| Area | Where the real convention is |
|---|---|
| Backend | [`02-code-style.md`](../architecture/c4/backend/practice/02-code-style.md) for names, [`01-layout-and-boundaries.md`](../architecture/c4/backend/practice/01-layout-and-boundaries.md) for folders |

The code convention of each area is defined in its own practice guide.

## 4. Infrastructure Resource Naming

No cloud resources or environments exist: the service only runs locally (see [backend architecture §8](../architecture/c4/backend/architecture.md#8-deploy-and-environments)). The Compose service is named `api`.

## 5. Open Items

- None. Branch and commit naming is defined in `.claude/skills/_shared/pr-conventions.md`.
