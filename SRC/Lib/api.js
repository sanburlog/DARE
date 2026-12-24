export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// The session also lives in a cookie, but embedded previews can block cookies,
// so the token from sign-in rides along as an Authorization header too.
const TOKEN_KEY = "dare-session-token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode or storage disabled: cookies still cover normal browsing */
  }
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// A request that never answers shouldn't leave a page on its skeleton forever.
const REQUEST_TIMEOUT_MS = 20000;

export async function api(path, { method = "GET", body, signal } = {}) {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const opts = {
    method,
    credentials: "same-origin",
    headers: { Accept: "application/json", ...authHeaders() },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`/api${path}`, opts);
  } catch (err) {
    if (err && err.name === "AbortError" && signal && signal.aborted) throw err;
    if (timeout.aborted || (err && err.name === "TimeoutError")) {
      throw new ApiError("The server took too long to answer. Try again.", 0);
    }
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }
  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    throw new ApiError((data && data.error) || "Something went wrong. Try again.", res.status);
  }
  return data;
}

export async function uploadPhoto(file) {
  let res;
  try {
    res = await fetch("/api/upload", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": file.type || "application/octet-stream", ...authHeaders() },
      body: file,
    });
  } catch {
    throw new ApiError("That photo didn't upload. Try again.", 0);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) throw new ApiError((data && data.error) || "That photo didn't upload. Try again.", res.status);
  return data;
}

export function newIdempotencyKey() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through to timestamp key */
  }
  return `k-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
