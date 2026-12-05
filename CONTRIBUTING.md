# Contributing to Marble Finances

First off, thank you for considering contributing to Marble Finances! Your help is what makes this project possible.

## 1. Where do I go from here?

If you've noticed a bug or have a feature request, please [open an issue](https://github.com/zelenia-labs/marble-finances/issues) on GitHub.

## 2. Fork & Create a Branch

If you'd like to contribute code:
1. [Fork the repository](https://github.com/zelenia-labs/marble-finances/fork).
2. Create a branch with a descriptive name:

```bash
# For a specific issue
git checkout -b 123-fix-chart-overlap

# For a general fix/feature
git checkout -b feature/dynamic-viewport
```

## 3. Development Setup

We use `pnpm` for package management. Please ensure you have it installed.

```bash
# Install dependencies
pnpm install

# Start the development server
pnpm run start

# Run unit tests
pnpm run test

# Run linting
pnpm run lint
```

## 4. Coding Standards

To maintain high code quality, please follow the guidelines listed in the AGENTS.md file.

## 5. Commit Message & Release Conventions

This project strictly enforces the [Conventional Commits](https://www.conventionalcommits.org/) specification locally via Husky (`.husky/commit-msg` running `pnpm exec commitlint --edit "$1"`) and `.commitlintrc.json` (`@commitlint/config-conventional`), and automates SemVer releases via [Release Please](https://github.com/googleapis/release-please) (`.github/workflows/release-please.yml`).

### Format

```text
<type>(<optional-scope>): <description in imperative mood, lowercase>

[optional body]

[optional footer(s)]
```

### Permitted Types & SemVer Release Impact

| Type                          | SemVer Impact                  | Description                                             |
| :---------------------------- | :----------------------------- | :------------------------------------------------------ |
| `feat:`                       | **MINOR** (`0.1.0` -> `0.2.0`) | A new feature                                           |
| `fix:`                        | **PATCH** (`0.1.0` -> `0.1.1`) | A bug fix                                               |
| `perf:`                       | **PATCH**                      | Performance improvement                                 |
| `feat!:` / `BREAKING CHANGE:` | **MAJOR** (`1.0.0` -> `2.0.0`) | Breaking API or architectural change                    |
| `build:`                      | No bump                        | Build system or external dependency changes             |
| `chore:`                      | No bump                        | Maintenance or tooling changes                          |
| `ci:`                         | No bump                        | CI/CD configuration and workflow updates                |
| `docs:`                       | No bump                        | Documentation updates                                   |
| `refactor:`                   | No bump                        | Code change that neither fixes a bug nor adds a feature |
| `revert:`                     | No bump                        | Reverts a previous commit                               |
| `style:`                      | No bump                        | Code style/formatting changes that do not affect logic  |
| `test:`                       | No bump                        | Adding or correcting tests                              |

> [!IMPORTANT]
> **Pull Request Titles**: Pull Request titles must also follow the Conventional Commits format (validated in CI by `.github/workflows/pr-title-check.yml` via `amannn/action-semantic-pull-request`), because Squash & Merge uses the PR title as the commit message on `main`.

## 6. Make a Pull Request

Before submitting your PR:
1. Sync your local `main` branch with the upstream repository.
2. Rebase your feature branch on `main`.
3. Ensure all tests and linting pass.

```bash
git checkout main
git pull origin main
git checkout your-branch-name
git rebase main
git push origin your-branch-name --force-with-lease
```

Finally, open a Pull Request on GitHub with a Conventional Commit title (e.g., `feat: add dynamic viewport`). Be sure to describe your changes and link to any relevant issues.

Thank you for helping us make this app better!
