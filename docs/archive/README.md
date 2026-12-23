# Archived frontend notes

These files are the frontend's **old notes on the backend API contracts**. Each one summarised a backend document for frontend work and listed where the frontend was behind it.

## Status

- **Kept as history.** They show what was agreed and assumed while each feature was built.
- **No longer maintained.** Do not update them, and do not use them as the current description of the frontend.
- **The backend repository is the source of truth for API contracts.** See [`Sprintory_Backend/docs/`](https://github.com/ahmedelkhalifa/Sprintory_Backend/tree/main/docs).
- **The current frontend documentation is in [docs/](../README.md).** Each feature page links to the backend documents it relies on.

## Contents

| Path | What it is |
| --- | --- |
| [dev-docs/](dev-docs/) | All 37 files from the old `dev-docs/` folder, moved with `git mv`. Names and contents are unchanged. [dev-docs/README.md](dev-docs/README.md) is the old index, with its "Frontend status and gaps" table. |
| [teams-frontend-integration.md](teams-frontend-integration.md) | An early note on the Teams contract. It was the only file in `docs/` before this change. |

## Known problems with these files

- **Links to source code are broken.** The files link to code with paths like `../src/...` and `../CLAUDE.md`. Those paths were relative to the old `dev-docs/` folder, so from `docs/archive/dev-docs/` they no longer resolve. Links between the archived files still work. The links were left unchanged so the files stay exactly as written.
- **Some statuses are out of date.** As of 23 Dec 2026, backend `main` has the endpoints that the old index lists as missing or "on its branch". This covers attachments, retrospectives, project health, GitHub and calendar integrations, and suggested priorities. Each page in [docs/features/](../features/) gives the current status.
- **Dates are 2026 sprint dates.** Each summary matched its backend document only as of the date given in the old index.
