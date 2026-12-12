import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1",
  withCredentials: true,
});

// fired when the refresh fails, i.e. the session is over
export const AUTH_EXPIRED_EVENT = "auth:session-expired";
const AUTH_PATHS = ["/auth/login", "/auth/register", "/auth/refresh"];
let refreshPromise = null;

// fired when the open project's state may have changed under the page: a write refused because it is completed or
// archived (409 "Project is read-only."), or a lifecycle / handover notification opened. The project (and a handover
// list) load again (ProjectAccessGuard)
export const PROJECT_STATE_STALE_EVENT = "project:state-stale";

// refresh tokens are single use, so everything that refreshes (this interceptor, the notification stream)
// shares one request: a second, parallel refresh would send the already rotated token and fail
export const refreshSession = () => {
  refreshPromise ??= api.post("/auth/refresh").finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
};

// Add a response interceptor to handle 401 errors and refresh the token
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    // a file download asks for a Blob, so its JSON error is one too: read it, or no `code` is found below or in the page
    if (err.response?.data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await err.response.data.text());
      } catch {
        // not JSON, so there's no code to read
      }
    }

    // the backend documents this exact text for the lifecycle's read-only conflict; the code is the general CONFLICT
    if (err.response?.status === 409 && err.response.data?.message === "Project is read-only.") {
      window.dispatchEvent(new Event(PROJECT_STATE_STALE_EVENT));
    }

    const config = err.config;
    const isAuthPath = AUTH_PATHS.some((path) => config?.url?.includes(path));
    // only an expired/missing access token is worth a refresh (not e.g. INVALID_TOKEN)
    const isAuthError = err.response?.data?.code === "AUTHENTICATION_ERROR";

    if (err.response?.status !== 401 || !isAuthError || isAuthPath || config._retry) {
      return Promise.reject(err);
    }
    config._retry = true;

    try {
      // share one refresh between all requests that failed at the same time
      await refreshSession();
      return api(config); // retry the original request
    } catch (refreshErr) {
      // AuthProvider clears the user and ProtectedRoute redirects with state.from,
      // so login can send them back (a hard redirect would lose where they were).
      // /auth/me failing is already handled by AuthProvider
      if (!config.url.includes("/auth/me")) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
      return Promise.reject(refreshErr);
    }
  },
);

export default api;
