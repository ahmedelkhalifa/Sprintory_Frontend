# Configuration and deployment

Environment variables, the build, static files and what a deployment needs. Only facts that can be checked in this repository or in the backend's [deployment.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/deployment.md) are written here. Production hosting details that are not in either repository are marked as unknown.

**Related:** [development-and-testing.md](development-and-testing.md) · [authentication.md](authentication.md) · [api-integration.md](api-integration.md)

## 1. Environment variables

Vite reads `.env`, `.env.local`, `.env.[mode]` and `.env.[mode].local`. Only variables that start with `VITE_` reach the code, as `import.meta.env.VITE_…`. **They are fixed at build time**: changing one needs a new build, or a dev server restart.

| Variable | Default | Read in | Meaning |
| --- | --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8080/api/v1` | [client.js](../src/api/client.js) | Backend base URL **including `/api/v1`**. The origin is also used for Google sign-in (`/oauth2/authorization/google`), file URLs and the chat WebSocket (`/ws/chat`). |
| `VITE_SKIP_AUTH` | off | [AuthProvider.jsx](../src/context/AuthProvider.jsx) | `true` uses a fake user without `/auth/me`. For local work without a backend only; put it in `.env.local`. **Never in a deployed build.** |
| `VITE_ENABLE_JIRA_IMPORT` | off | [settingsSections.js](../src/components/projects/settings/settingsSections.js) | `true` shows Settings → Import from Jira. The backend needs its own `SPRINTORY_JIRA_IMPORT_ENABLED`. Turn it on only for an approved migration window. |

[.env.example](../.env.example) lists them. `.env` and `*.local` are gitignored. Values here are public once built into the bundle, so **never put a secret in a `VITE_` variable**.

## 2. Vite

[vite.config.js](../vite.config.js) adds `@vitejs/plugin-react` and limits dependency scanning to `index.html` (`optimizeDeps.entries`), because the landing page's template in `public/` has imports Vite can't resolve. There is no proxy, no alias, no custom port and no manual chunking.

- The dev server runs on port 5173 by default.
- `index.html` at the root loads `/src/main.jsx`.
- **There is no dev proxy.** The browser calls the backend cross-origin, as in production, so the backend's CORS must allow the dev origin.

## 3. Build output

`npm run build` writes to `dist/` (gitignored):

- `index.html`;
- one JavaScript bundle and one CSS file with hashed names in `dist/assets/`;
- the contents of `public/`, copied as they are.

The app is **not code-split**. The bundle is large: about 2.7 MB before compression (about 0.8 MB gzip), and Vite prints a chunk-size warning.

## 4. Cookies, CORS and the two origins

The frontend and the API are separate applications on different origins. From the backend's deployment guide:

- **Same site.** Production uses `app.<domain>` for the frontend and `api.<domain>` for the API. The auth cookies are `SameSite=Lax`, so the two must be on the same site, or the browser drops the cookies on API calls.
- **CORS.** The backend allows exactly one origin, its `FRONTEND_URL`, with credentials. In development that is `http://localhost:5173`.
- **Credentials.** Every request sends credentials (`withCredentials: true`; `EventSource` with `{ withCredentials: true }`).
- **HTTPS.** Production cookies are `Secure`. The real Slack sign-in also needs an https frontend.
- **Proxies.** They must not buffer the SSE streams. The backend sends `X-Accel-Buffering: no` and asks to check proxy buffering on the actual deployment.

## 5. Routing on the host

The app uses `BrowserRouter`, so **every unknown path must serve `index.html`**. This covers deep links such as `/workspaces/acme/projects/7/board` and the emailed links. Without this fallback a reload or an emailed link answers 404 from the host. How the production host does this is not in this repository.

## 6. Static assets and the landing page

| Path | What it is |
| --- | --- |
| [public/welcome/index.html](../public/welcome/index.html) + `public/welcome/assets/` | The public marketing page. It is static, with its own CSS and scripts and no React. It ships with the app at `/welcome/index.html`. Use the full file name: in development Vite answers `/welcome/` with the app. A signed-out visitor at `/` is sent there with a full page load. Its buttons go to `/register` and `/login`. |
| [public/welcome/how-to-use.html](../public/welcome/how-to-use.html) + `public/welcome/guide/` | The help page, in the landing page's design: the tutorial videos and the written user guide, with the guide as a PDF. It is linked from the landing page and from the app's account menu, where it opens in a new tab. |
| `public/welcome/favicon.svg`, `share.jpg` | The landing page's icon and social preview |
| `public/images/` | Pictures used on the auth pages |
| [src/assets/jira-import-guide/](../src/assets/jira-import-guide/) | Screenshots for the Jira export guide, bundled by Vite |

The landing page's working files (`.taste-skill/`) are gitignored.

The app takes both addresses from [utils/landing.js](../src/utils/landing.js).

**The help page's files** are in `public/welcome/guide/`: `videos/`, `img/` (screenshots, also the videos' preview pictures) and `sprintory-user-guide.pdf`. The PDF has the same text as the page, so change both.

- **To add a video:** put the file in `videos/`, add a row to the list in the page, and add its text and moments under the same number in the script at the end of the page.
- **Links into the page:** `#video-03` opens a video, `#backlog` a section of the guide.
- **To serve the videos from somewhere else:** replace `guide/videos/` in the rows and in the player.
- **The host** must serve `/welcome/...` as real files before its fallback to the app, and support range requests, so people can skip within a video.

## 7. Deployment

| Fact | Source |
| --- | --- |
| The backend runs on one VPS with Docker Compose and Nginx Proxy Manager. | backend [deployment.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/deployment.md) |
| The frontend and the API sit on one domain: the frontend on `app.example.com`, the API on `api.example.com`. Otherwise the browser doesn't send the login cookies. | backend [deployment.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/deployment.md) |
| The backend's `FRONTEND_URL` is the exact https address of the frontend, for example `https://app.example.com`. | backend [deployment.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/deployment.md) |
| The proxy has WebSockets turned on for the chat, accepts uploads of at least 101 MB, and waits at least 60 s for an answer, because Rin can take about 50 s. | backend [deployment.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/deployment.md) |
| Frontend routes must match `VERIFY_EMAIL_PATH`, `RESET_PASSWORD_PATH`, `INVITE_PATH`, `OAUTH2_SUCCESS_PATH` and `OAUTH2_FAILURE_PATH`. | backend [reference/configuration.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/reference/configuration.md); see [api-integration.md §9](api-integration.md#9-frontend-routes-the-backend-depends-on) |
| Pull requests show a Cloudflare Pages check. | GitHub PR checks |

**Not in this repository:** a Dockerfile, an Nginx config, a CD workflow, the production `VITE_API_URL` value, and the Cloudflare Pages project settings (build command, output folder, environment variables, SPA fallback). Ask the team before you assume any of them.

A build for any host needs:

1. `VITE_API_URL=https://api.<domain>/api/v1` set at build time.
2. `npm ci && npm run build`.
3. `dist/` served with an `index.html` fallback for unknown paths.
4. The backend's `FRONTEND_URL` set to the exact frontend origin.
