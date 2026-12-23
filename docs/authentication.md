# Authentication

How users sign up, sign in and stay signed in, and how the frontend protects its routes.

**Backend contract:** [auth-endpoints.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/auth-endpoints.md) (endpoints, cookies, every error code), [workspaces-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/workspaces-docs.md) (invitations).
**Related:** [architecture.md](architecture.md) · [api-integration.md](api-integration.md) · [configuration-and-deployment.md](configuration-and-deployment.md#4-cookies-cors-and-the-two-origins)

**Status:** implemented. The backend auth flows are in backend `main`. The frontend has no automated tests for the forms or for the client's refresh logic; `validateResetPassword`, `invitePath` and `sameEmail` have unit tests in `tests/utils.test.js` (see [development-and-testing.md](development-and-testing.md)).

## 1. Key decisions

| Decision | Why | Consequence |
| --- | --- | --- |
| **The access and refresh tokens live in HttpOnly cookies that the backend sets.** The frontend never reads, stores or sends a token itself: nothing in localStorage, sessionStorage or JS memory. | Scripts cannot steal the tokens. | Login state is known only from `GET /auth/me`. Every request needs `withCredentials: true`. Frontend and API must be same-site (see [configuration-and-deployment.md](configuration-and-deployment.md#4-cookies-cors-and-the-two-origins)). |
| **One shared refresh request (single flight).** | Refresh tokens are single use. A second parallel refresh would send the already rotated token, fail, and log the user out. | Everything that refreshes calls `refreshSession()` from [client.js](../src/api/client.js); nothing posts `/auth/refresh` directly. |
| **Branch on the error `code`, never on `message`.** | Messages may change; codes are the contract. Messages are safe to show. | See the codes table below. |
| **A redirect to login keeps the destination** (`state.from`). | The user returns where they were after signing in. | Don't use hard redirects (`window.location`) for expired sessions. |
| **CSRF protection is `SameSite=Lax` on the cookies** (decided by the backend). | The backend disabled Spring's CSRF tokens. | Keep state-changing calls on POST / PATCH / PUT / DELETE; never move the cookies to `SameSite=None`. |

## 2. Files

| File | Role |
| --- | --- |
| [src/api/client.js](../src/api/client.js) | The axios instance, the 401 refresh interceptor, `refreshSession()`, `AUTH_EXPIRED_EVENT`. |
| [src/api/authApi.js](../src/api/authApi.js) | `signUp`, `verifyEmail`, `requestPasswordReset`, `resetPassword`, `signInWithEmail`, `continueWithGoogle`. |
| [src/context/AuthProvider.jsx](../src/context/AuthProvider.jsx), [AuthContext.js](../src/context/AuthContext.js) | `{ user, setUser, loading, logout }` through `useAuth()`. |
| [src/components/general/ProtectedRoute.jsx](../src/components/general/ProtectedRoute.jsx) | Guards every signed-in route. |
| [src/pages/auth/](../src/pages/auth/) | `LoginPage`, `RegisterPage`, `ActivateAccountPage`, `VerifyEmailPage`, `ResetPasswordPage`. |
| [src/components/auth/](../src/components/auth/) | `LoginForm`, `RegisterForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `GoogleButton`, `AuthCard`, `AuthHero`, `OrDivider`. |
| [src/components/layouts/AuthLayout.jsx](../src/components/layouts/AuthLayout.jsx) | Exactly one screen tall; only the form column scrolls. Has a language menu with English only (a placeholder, no i18n). |
| [src/utils/validation.js](../src/utils/validation.js) | `validateEmail`, `validatePassword`, … They return `{ field: message }` with only the invalid fields. |
| [src/utils/invitation.js](../src/utils/invitation.js) | `INVITE_PATH`, `invitePath`, the pending invitation in localStorage. |
| [src/pages/workspace/AcceptInvitePage.jsx](../src/pages/workspace/AcceptInvitePage.jsx) | The emailed invitation link. |

## 3. Flows

### 3.1 Registration and email verification

1. `/register` → `POST /auth/register`. This sets no cookies; the user is not signed in.
2. `/activate-account` shows "check your inbox". The email is passed in router state.
3. The user opens the emailed link `/verify-email?token=…` → `POST /auth/verify-email` **once**. A `useRef` guards the call because the token is single use and StrictMode runs effects twice.
4. → `/login` with `state.verified`, which shows a success notice.

There is no "resend" endpoint. Registering the same unverified email again sends a new link.

### 3.2 Login

`LoginForm` validates on blur and on submit. It then calls `POST /auth/login { email, password, rememberMe }`, followed by `GET /auth/me`. It stores the user with `setUser` and goes to `state.from` or `/`. `/` is [HomeRedirect](../src/pages/home/HomeRedirect.jsx), which opens the current workspace.

| Response | What the form shows |
| --- | --- |
| no response | "Can't reach the server." |
| `VALIDATION_ERROR` | `fieldErrors` mapped onto the fields |
| `PROVIDER_MISMATCH` | message under the email field (the account uses Google) |
| anything else (e.g. `AUTHENTICATION_ERROR`) | the backend's message |

### 3.3 Password reset

`/reset-password` (linked from the login form) → `POST /auth/forgot-password`. This always answers `202`, so the page never claims that an email was sent. The emailed link opens `/reset-password?token=…` → `POST /auth/reset-password { token, newPassword }` → `/login` with `state.passwordReset`. `INVALID_TOKEN` means the link expired or was already used.

### 3.4 Google sign-in

`continueWithGoogle()` does a full-page navigation to `{backend origin}/oauth2/authorization/google`. This path is outside `/api/v1`, so the origin is taken from `VITE_API_URL`. The backend sets the cookies and redirects to `OAUTH2_SUCCESS_PATH` (default `/`). On failure it redirects to `OAUTH2_FAILURE_PATH` (default `/login`) with `?error=<code>`.

> **Known gap:** the login page does not read `?error=`. A failed Google sign-in, for example `USE_PASSWORD_LOGIN` for an email that already has a password, lands on the login form with no message.

### 3.5 Invitations

```mermaid
flowchart TD
  L["Email link /accept-invite?token=…"] --> K["POST /invitations/lookup (no login)<br/>workspace + invited email"]
  K -->|signed in, same email| J["Join workspace → POST /invitations/accept → workspace"]
  K -->|signed in, other email| S["Offer to sign out"]
  K -->|signed out| P["Keep token in localStorage<br/>→ login / register with the email filled in"]
  P --> V["after login, register → verify → login, or Google"]
  V --> R["ProtectedRoute sees the pending invite<br/>→ back to /accept-invite"]
```

`ProtectedRoute` checks `pendingInvite()` on every signed-in render. Google sign-in always lands on `/`, so this check is what brings the invitee back.

### 3.6 Session, refresh and expiry

```mermaid
sequenceDiagram
  participant P as Page
  participant C as client.js
  participant B as Backend
  P->>C: GET /projects/7
  C->>B: request (cookies)
  B-->>C: 401 AUTHENTICATION_ERROR
  C->>C: refreshSession() (shared promise)
  C->>B: POST /auth/refresh (refresh cookie)
  alt refresh ok
    B-->>C: 200 + new cookies
    C->>B: retry GET /projects/7 (once, config._retry)
    B-->>P: 200
  else refresh fails
    C-->>C: dispatch AUTH_EXPIRED_EVENT (not for /auth/me)
    Note over P: AuthProvider sets user = null →<br/>ProtectedRoute → /login with state.from
  end
```

The interceptor's rules:

- Only a `401` with code `AUTHENTICATION_ERROR` triggers a refresh. Other 401s pass through to the caller; for example, `INVALID_TOKEN` from an email link.
- Requests to `/auth/login`, `/auth/register` and `/auth/refresh` are never refreshed.
- Each request is retried once at most.
- If `/auth/me` fails, `AuthProvider` handles it itself; no event is fired.
- **`EventSource` cannot refresh by itself.** The notification and work streams call `refreshSession()` when the stream closes, then reconnect.
- **Pictures and files are loaded through the client as Blobs**, never through a bare `<img src>` or link, so an expired session is refreshed first (see [features/files-and-images.md](features/files-and-images.md)).

### 3.7 Logout

`logout()` calls `POST /auth/logout`; the backend clears the cookies and revokes the refresh tokens on every device. The user is cleared locally even if the request fails.

## 4. Protected routes

`ProtectedRoute` is a layout route in [App.jsx](../src/App.jsx):

| State | Result |
| --- | --- |
| `loading` | a centred spinner |
| no user at `/` | full page load of the landing page `/welcome/index.html` |
| no user elsewhere | `<Navigate to="/login" state={{ from: location }} replace />` |
| user with a pending invitation | `/accept-invite?token=…` |
| user | `<Outlet />` |

After sign-in, permission checks happen per workspace and project in the access guards (see [architecture.md](architecture.md#4-access-guards)) and per control with `can(project, permission)` (see [features/projects-and-permissions.md](features/projects-and-permissions.md)).

## 5. Development bypass

`VITE_SKIP_AUTH=true` in `.env.local` makes `AuthProvider` skip `/auth/me` and use a fake user (`Dev User`). It is a temporary development aid from before the backend existed. API calls still fail without a backend. **Never set it in a deployed build.**

## 6. Error codes used in auth screens

| Code | Status | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | `fieldErrors` as `{ field: message }`; maps onto form `errors` state |
| `AUTHENTICATION_ERROR` | 401 | wrong credentials on login; elsewhere, an expired access cookie (the client refreshes) |
| `INVALID_TOKEN` | 401 | the email link expired or was used (the backend message talks about signing in, so pages show their own text) |
| `ACCOUNT_NOT_ACTIVATED` | 403 | login before the email was verified |
| `PROVIDER_MISMATCH` | 409 | the account signs in with Google |
| `CONFLICT` | 409 | email already registered and verified |
| `SERVICE_UNAVAILABLE` | 503 | the verification email could not be sent; nothing was saved |

The backend document has the full list with exact statuses.

## 7. Limitations

- The login page shows no error after a failed Google sign-in (§3.4).
- There is no screen for changing the password while signed in, and no screen for active sessions.
- The language menu on the auth pages offers only English.
- No automated tests cover the interceptor, `AuthProvider` or `ProtectedRoute`. Check them by hand in a browser against the real backend (see [development-and-testing.md](development-and-testing.md#6-manual-verification)).
