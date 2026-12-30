# Contributing to Compass Analytics

Thank you for your interest in contributing to **Compass Analytics**! Whether you're reporting a bug, improving documentation, writing tests, or contributing code, your help is always welcome.

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to Contribute

You don't need to write code to make a meaningful contribution:

- **Report bugs:** Let us know when something isn't working as expected.
- **Suggest improvements:** Share ideas for new features, UX improvements, or better workflows.
- **Improve documentation:** Fix typos, clarify setup steps, or expand guides.
- **Add or update translations:** Help make the dashboard available in more languages (see [Internationalization](AGENTS.md#internationalization-i18n)).
- **Write tests or code:** Fix issues, improve test coverage, or build new features.

## Reporting Bugs & Suggesting Ideas

**Found a security vulnerability?** Please don't open a public issue. Report it privately as described in our [Security Policy](SECURITY.md).

Before opening a new issue, please do a quick search of [existing GitHub issues](https://github.com/tabiya-tech/compass-analytics/issues) to see if it has already been raised.

- **For bugs:** Include what you did, what you expected to happen, what actually happened, and any relevant logs or screenshots. Leave out real jobseeker data.
- **For feature ideas:** Describe the problem you're trying to solve and how the idea would help implementers, funders, or developers.

If you're planning a large change, opening an issue first is a great way to align on the approach before spending time writing code.

## Making a Code Contribution

1. **Fork and branch**
   Fork the repository, clone your fork locally, and create a new branch from `main`:

   ```bash
   git checkout -b my-short-branch-name
   ```

2. **Set up your local environment**
   - **Commit message hook:** every commit message must follow our [commit message convention](#commit-messages-and-pull-request-titles). The repository's `commit-msg` hook checks each commit and rejects messages that don't follow it. It needs only Python 3.9+, and you don't have to install anything:
     - `./run-before-merge.sh` (step 4) turns it on the first time you run it. To have your commits checked from the start, turn it on yourself now:

       ```bash
       git config core.hooksPath .githooks
       ```

     This setting replaces `.git/hooks`, so any hooks you keep there stop running.
   - **Subprojects:** you need Node.js 24 and Yarn for the frontend, and Python 3.11 and Poetry 2.1.4 for the backend. The frontend needs both, because its API types are generated from the backend. Then follow the README of the subproject you're working on:
     - [backend/README.md](backend/README.md)
     - [iac/README.md](iac/README.md)

     For the frontend, run `yarn install` and `yarn dev` in `frontend/`, and see [frontend/.env.example](frontend/.env.example) for its settings.

3. **Make your changes**
   Keep pull requests focused on one change at a time so they are easier to review.

4. **Run the checks**
   Before opening a pull request, run the pre-merge script from the repository root in a bash-compatible terminal (Linux, macOS, or Cygwin; Windows cmd and PowerShell are not supported):

   ```bash
   ./run-before-merge.sh
   ```

   The script asks which subproject to check, and then checks its formatting and linting, builds it, and runs its tests. It also turns on the commit message hook from step 2 if it isn't on yet. If it fails, double-check that the subproject setup in step 2 is complete.

   CI also runs the frontend's Storybook and accessibility tests. To run them, run `npx playwright install chromium` once, and then `yarn test:storybook` and `yarn test:accessibility` in `frontend/`.

5. **Open a Pull Request**
   Push your branch to your fork and open a pull request targeting `main`. Briefly explain what changed and why, and reference any related GitHub issue (for example, `Closes #123`) or Jira ticket (for example, `CORE-123`).

## Code Style & Testing

- **Frontend:** formatted with [Prettier](https://prettier.io/) ([frontend/.prettierrc.json](frontend/.prettierrc.json)) and linted with [Oxlint](https://oxc.rs/docs/guide/usage/linter) ([frontend/.oxlintrc.json](frontend/.oxlintrc.json)). Run `yarn format` in `frontend/` to auto-format.
- **Backend:** checked with [Pylint](https://pylint.readthedocs.io/) and `pylint-pydantic` ([backend/.pylintrc](backend/.pylintrc)), and with [Bandit](https://bandit.readthedocs.io/) ([backend/bandit.yaml](backend/bandit.yaml)).
- **Tests:** see our [testing guidelines](testing-guidelines.md) (BDD style) and [snapshot testing guidelines](snapshot-testing-guidelines.md).
- **Architecture:** [AGENTS.md](AGENTS.md) describes how the frontend and the backend are built, and how their types are kept in sync.

*(Tip: if you use IntelliJ IDEA, restart the IDE after changing the Prettier configuration.)*


## Commit Messages and Pull Request Titles

Both your **commit messages** and your **pull request title** must follow [Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```text
<type>(<optional scope>): <description>
```

- **Commit messages:** the first line (the subject) of every commit follows this format. If the change needs more explanation, add a body after a blank line. The [`commit-msg` hook](#making-a-code-contribution) checks this as you commit. It accepts messages that git writes for you, such as merge commits, `Revert "…"` and `fixup!`.
- **Pull request titles:** we use **Squash and merge** on `main`, so **your pull request title becomes the commit message on `main`**. The **Validate PR title** check enforces the format on every pull request. You don't need to squash your commits yourself.

For breaking changes, add `!` before the colon (e.g., `feat(backend)!: change the /api/me response format`) and explain the migration under `BREAKING CHANGE:` in the commit body and the PR description.

### Allowed Types

| Type | When to use | Example |
| --- | --- | --- |
| `feat` | A new user-facing or API feature | `feat(overview): add a date range filter` |
| `fix` | A bug fix | `fix(backend): scope jobseekers to the institution` |
| `docs` | Documentation-only changes | `docs: clarify the bootstrap users script` |
| `refactor` | Code restructuring without behavior changes | `refactor(backend): simplify the permission checks` |
| `perf` | Performance improvements | `perf(backend): add an index for the jobseeker lookup` |
| `test` | Adding or updating tests | `test(jobseekers): cover the empty table` |
| `build` | Build system, packaging, or dependency updates | `build(deps): bump fastapi` |
| `ci` | CI/CD workflow changes | `ci: run the commit-msg hook tests` |
| `chore` | Maintenance tasks outside app code and tests | `chore: update .env.example` |
| `style` | Formatting or whitespace-only changes | `style(frontend): format components with Prettier` |
| `revert` | Reverting a previous commit | `revert: feat(overview): add a date range filter` |

### Quick Rules

- **Scope** (optional): lowercase only (e.g., `frontend`, `backend`, `iac`, `auth`, `modules`, `jobseekers`, `institutions`, `overview`, `branding`, `i18n`, `deps`, `ci`, `docs`).
- **Description:** start with a lowercase letter (or digit), use imperative mood (`add`, `fix`, not `added`/`fixes`), and do not end with a period (`.`).
- **Length:** aim for 72 characters or fewer (100 characters max).
- **Jira ticket (optional):** if your change corresponds to a Jira ticket, you can include the key in parentheses at the end of the commit subject or PR title (for example, `feat(modules): compare A/B test arms (CORE-929)`).

If the **Validate PR title** check fails, simply click **Edit** next to your PR title on GitHub and save. The check re-runs automatically with no need to force-push.

To check a title before opening your PR, run the same validator the check uses ([.githooks/commit-msg](.githooks/commit-msg)):

```bash
python3 .githooks/commit-msg --title="feat(overview): add a date range filter"
```

## License

By contributing to Compass Analytics, you agree that your contributions will be licensed under the project's [MIT License](LICENSE).
