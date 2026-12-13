# Naming Conventions

> Covers the naming of **documentation** (folders/files in `docs/`). Naming of **code** (file/type/constant) is the responsibility of each practice guide per area — linked in §3, not repeated here.

## 1. Documentation Folder and File

- **Documentation folder and file names are always in English, kebab-case** (e.g. `entrance/access`; `use-case-map.md`).
- **Content and titles inside the file are in English** — the only exception is proper names (e.g. a tool name, an RBAC role).
- The same convention applies to the whole taxonomy of `docs/` — it is not exclusive to `docs/features/`, where the convention originated. That folder is created with the first journey.

## 2. IDs Inside a Document

See [`docs-features-conventions.md`](../../.claude/skills/_shared/docs-features-conventions.md) for the format used in `docs/features/` (`<PREFIX>-Rxx`, `FA-xx`/`FE-xx`, `<PREFIX>-Sxx`). General rule: every ID is stable — never renumbered after being cited in another file, even if the original item is removed.

## 3. Code Naming (per area — not duplicated here)

| Area | Where the real convention is |
|---|---|
| Backend | Not written yet: `../architecture/c4/backend/practice/` is created once the code has enough modules to set patterns. Folder layout is in [ADR 0001](../decisions/0001-modular-monolith-infrastructure-and-modules.md) |

The code convention of each area is defined in its own practice guide.

## 4. Infrastructure Resource Naming

No cloud resources or environments exist: the service only runs locally (see [backend architecture §8](../architecture/c4/backend/architecture.md#8-deploy-and-environments)). The Compose service is named `api`.

## 5. Open Items

- None. Branch and commit naming is defined in `.claude/skills/_shared/pr-conventions.md`.
