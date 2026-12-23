# Development and testing

How to set up, run, check and test the frontend. This page also says what the automated checks do **not** cover.

**Related:** [configuration-and-deployment.md](configuration-and-deployment.md) · [architecture.md](architecture.md) · [CLAUDE.md](../CLAUDE.md)

## 1. Requirements

| Tool | Version |
| --- | --- |
| Node.js | CI uses **Node 24** ([ci.yml](../.github/workflows/ci.yml)). `package.json` has no `engines` field. Vite 8 needs a recent Node; Node 22 also works for lint, tests and build. |
| npm | the one that comes with Node; `package-lock.json` is committed, so use `npm ci` for a clean install |
| Backend | [Sprintory_Backend](https://github.com/ahmedelkhalifa/Sprintory_Backend) running locally for almost every screen (its own README and `CLAUDE.md` explain how: Java 17, PostgreSQL, Mailpit for emails) |

## 2. Install and run

```bash
npm ci
cp .env.example .env        # then set VITE_API_URL
npm run dev                 # http://localhost:5173
```

- **The dev server must run on `http://localhost:5173`**, the backend's default `FRONTEND_URL`. Otherwise CORS and cookies fail. If port 5173 is busy, Vite picks another port, and sign-in then breaks.
- After changing a `VITE_*` variable, restart the dev server: the values are fixed at start.
- Without a backend, `VITE_SKIP_AUTH=true` in `.env.local` renders the protected pages with a fake user, but every API call still fails (see [authentication.md](authentication.md#5-development-bypass)).

## 3. Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with React Fast Refresh |
| `npm run lint` | ESLint over the repository ([eslint.config.js](../eslint.config.js): flat config, `@eslint/js` recommended, `react-hooks`, `react-refresh`) |
| `npm test` | `node --test "tests/**/*.test.js"`: unit tests with Node's built-in runner |
| `npm run build` | production build into `dist/` |
| `npm run preview` | serves the built `dist/` locally |

There is no formatter, type checker or pre-commit hook. The code style is in [CLAUDE.md](../CLAUDE.md#conventions): 2-space indent, double quotes, semicolons, and function components as `const X = () => {}` with `export default X`.

## 4. Continuous integration

[.github/workflows/ci.yml](../.github/workflows/ci.yml) ("Frontend CI") runs on pull requests into `main`, on pushes to `main` and by hand. On Ubuntu with Node 24 it runs `npm ci`, `npm run lint`, `npm test` and `npm run build`. **All four must pass.**

Pull requests also show a Cloudflare Pages check. It is configured outside this repository (see [configuration-and-deployment.md](configuration-and-deployment.md#7-deployment)).

## 5. Unit tests

### 5.1 What exists

- **45 test files** in [tests/](../tests/), one or more per helper module in [src/utils/](../src/utils/): `task.test.js`, `board.test.js`, `sprint.test.js`, `schedule.test.js`, `proposal.test.js`, `managementProposal.test.js`, `markdown.test.js`, `richText.test.js`, `slack.test.js`, …
- They test **pure functions**: request builders, validators, view models, path builders, formatting, Markdown safety. `jiraTables.test.js` also builds the TipTap schema in Node to check the editor's table nodes.
- **No test renders a React component.** There is no jsdom, no Testing Library, no browser runner and no end-to-end suite. Hooks, contexts, the axios client and the pages have no automated tests.

The size of the suite changes with every feature. Run `npm test` to get the current count. Don't copy a number into documentation.

### 5.2 Writing a test

1. Put the logic in a pure helper in `src/utils/<area>.js`, with no React, no `window` and no axios.
2. Add or extend `tests/<area>.test.js`:

   ```js
   import test from "node:test";
   import assert from "node:assert/strict";
   import { progressLabel } from "../src/utils/milestone.js";

   test("progressLabel shows the task counts", () => {
     assert.equal(progressLabel({ basis: "TASKS", doneTasks: 2, totalTasks: 5 }), "2 / 5 tasks");
   });
   ```

3. Import with the `.js` extension. Node runs ES modules here (`"type": "module"`) without a bundler.
4. A helper that imports a `.jsx` file or a browser-only API cannot be tested this way. Keep such code out of `utils/`.

### 5.3 Where tests matter most

Request bodies, which must match the backend contract exactly (`taskChanges`, `sprintRequest`, `slackSwitchRequest`, `completeSprintRequest`). Anything that turns untrusted text into links or markup (`safeHref`, `safeGitHubUrl`, `utils/markdown.js`). Date maths (`localIsoDate`, `timelineRange`). Permission-based visibility (`settingsSectionsFor`, `reportsFor`, `canSeeAssistant`).

## 6. Manual verification

The automated checks prove that the code lints, its helpers behave and it builds. They do not prove that a screen works. Before a PR that changes a screen:

1. Run the backend locally from its `main` branch, or from the branch the feature needs, with a fresh database and its dev seed.
2. Sign in, open the screen, and check the main flow, the empty state, an error (for example, stop the backend) and a user without the permission (a Viewer, or a workspace admin outside the project).
3. For real-time features, use two browser windows with different users.
4. For read-only states, check a completed or archived project and an archived workspace.
5. Check both light and dark mode, and a narrow window.

## 7. Kinds of verification

When you document or report a feature, say which kind of check it had:

| Kind | Meaning |
| --- | --- |
| **Automated (CI)** | lint, unit tests of the helpers, build |
| **Manual, real backend** | clicked through in a browser against the real backend from its `main` branch |
| **Manual, stand-in** | checked against a mock or a temporary backend (a fake server, a local test rule); the real backend was missing at the time |
| **Backend integration tests** | the backend's own Testcontainers suite ([integration-tests.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/integration-tests.md)). It tests the API, not this frontend. |

The status line on each feature page uses these words. There is no end-to-end test that runs the frontend against the backend.

## 8. Contributor workflow

- **Branches.** Never commit to `main`. Use one branch per task, named like `features/<name>-pmp-123`, `UI/<name>`, `fix/<name>` or `docs/<name>`, and open a PR into `main`.
- **Commits and PRs** are written in English.
- **Documentation is part of the change.** When a feature changes, update its page in [docs/features/](README.md#features) and, if needed, [CLAUDE.md](../CLAUDE.md) in the same PR.
- **Backend changes** belong in the backend repository. Link its document rather than copying it.
- **Secrets.** Don't commit `.env`, `.env.local` or real tokens. `.env` and `*.local` are gitignored.
