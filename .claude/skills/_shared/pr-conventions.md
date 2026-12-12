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

- Message: `<prefix>: <description>`, one line, describing what the commit does. No body.
- Add only the files of the change, by name: `git add <file1> <file2> ...`. `git add -A`, `git add --all` and `git add .` are blocked by the hook `.claude/hooks/block-git-add-all.js`.
- Never discard changes that are not yours (`git checkout --`, `git restore`, `git reset --hard`, `git clean`).
- Check `git status` before each commit so that no unrelated file is included.

### Atomic commits

- One commit is one logical change: one fix, one feature, one rule, one document or one configuration. Do not mix topics in the same commit.
- Split a change into a sequence of commits when it has independent parts. Each commit should leave the repository in a valid state on its own.
- Documentation and code are separate commits, unless the code cannot make sense without its documentation in the same change.
- Commit the files of one part, in the order they depend on each other (for example, a config file before the file that uses it), and check `git status` before the next commit.
- Keep a commit small enough to be reviewed in one reading. If a commit needs an explanation longer than the subject line, split it.
- Reverting a commit must not break the others. If a change needs a follow-up fix, make it a new commit, not an amendment of an already shared commit.

## Pull request body

Read `.github/PULL_REQUEST_TEMPLATE.md` when the PR is created and fill in every section. Write the body to a temporary file and pass it with `--body-file`. The body ends with:

```
🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## Reviewers

No reviewers are assigned automatically. Do not pass `--reviewer` unless the user asks for it. Assignee: the authenticated user (`--assignee @me`).

## Validation before committing

Run these commands before committing. They are defined when the stack is chosen.

- Build: `{{BUILD_COMMAND}}`
- Lint: `{{LINT_COMMAND}}`
- Test: `{{TEST_COMMAND}}`

If a command is not defined yet, say so in the PR and describe the manual check performed.

## Continuous integration

No CI workflow exists yet. Record it as an open item when the stack is defined.

## `gh` not on the PATH

If `gh` is not found, try `"C:\Program Files\GitHub CLI\gh.exe" auth status` before asking for it to be installed.
