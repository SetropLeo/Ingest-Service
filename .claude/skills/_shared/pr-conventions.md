# Pull request conventions (Ingest Service)

Shared reference for branches, commits, labels and pull requests. Single source of truth — update it only here.

## Base branch

Every change starts from `origin/master` and returns through a pull request against `master`. Never branch from the local `master` without running `git fetch origin master` first. Never commit or push directly to `master`.

## Category of the change → branch, commit, PR

| Category      | Branch prefix | Commit prefix | PR title prefix | PR label        |
|---------------|---------------|---------------|-----------------|-----------------|
| `bug`         | `fix/`        | `fix:`        | `Fix:`          | `bug`           |
| `feature`     | `feat/`       | `feat:`       | `Feat:`         | `feature`       |
| `improvement` | `refactor/`   | `refactor:`   | `Refactor:`     | `improvement`   |
| `docs`        | `docs/`       | `docs:`       | `Docs:`         | `documentation` |
| `chore`       | `chore/`      | `chore:`      | `Chore:`        | `chore`         |

The commit prefix is lowercase; the PR title prefix is capitalized. A scope is optional in the commit, e.g. `fix(ingest): ...`.

## Labels

Create a missing label with:

```bash
gh label create <name> --color <color> --description "<description>" --force
```

| Label           | Color    | Description                  |
|-----------------|----------|------------------------------|
| `bug`           | `d73a4a` | Bug fix                      |
| `feature`       | `0052CC` | A new feature                |
| `improvement`   | `AD02FB` | Improvement                  |
| `documentation` | `0075ca` | Documentation                |
| `chore`         | `ededed` | Maintenance and configuration |

## Commits

- Subject: `<prefix>: <description>`, one line, describing what the commit does.
- Body: only the co-author trailer, separated by a blank line:

  ```
  Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>
  ```

- Add only the files of the change, by name: `git add <file1> <file2> ...`. `git add -A`, `git add --all` and `git add .` are blocked by the hook `.claude/hooks/block-git-add-all.js`.
- Never discard changes that are not yours (`git checkout --`, `git restore`, `git reset --hard`, `git clean`).
- Check `git status` before each commit so that no unrelated file is included.

## Pull request body

Read `.github/PULL_REQUEST_TEMPLATE.md` when the PR is created and fill in every section. Write the body to a temporary file and pass it with `--body-file`. The body ends with:

```
🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## Reviewers

No reviewers are assigned automatically. Do not pass `--reviewer` unless the user asks for it. Assignee: the authenticated user (`--assignee @me`).

## Validation before committing

There is no build, lint or test command yet, because the project has no stack. This section is to be defined when the first stack is chosen. Until then, describe in the PR how the change was checked.

## Continuous integration

No CI workflow exists yet. Record it as an open item when the stack is defined.

## `gh` not on the PATH

If `gh` is not found, try `"C:\Program Files\GitHub CLI\gh.exe" auth status` before asking for it to be installed.
