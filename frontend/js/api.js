// AJAX layer (Milestone 4): every call to the REST API goes through api() in this file.
// - The JWT from POST /auth/login is kept in localStorage ("Remember me") or sessionStorage and sent as
//   "Authorization: Bearer <token>" with every request.
// - A 401 answer means the token is missing or expired: the user is signed out and sent to #login.
// - Errors come back from the backend as {"error": "..."}; api() throws them as ApiError so the page can show the text.

const API_BASE = "../backend";
const AUTH_KEY = "varenne.auth";

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const Auth = {
  // { token, user: { id, first_name, email, role, ... } } or null for a guest
  get() {
    const saved = localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY);
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  },
  save(data, remember) {
    this.clear();
    (remember ? localStorage : sessionStorage).setItem(AUTH_KEY, JSON.stringify(data));
  },
  clear() {
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem(AUTH_KEY);
  },
  user() {
    return this.get()?.user || null;
  },
  isAdmin() {
    return this.user()?.role === "admin";
  }
};

// api("GET", "/products") or api("POST", "/cart-items", { variant_id: 9 })
async function api(method, path, body) {
  const headers = { Accept: "application/json" };
  const auth = Auth.get();
  const signingIn = path === "/auth/login" || path === "/auth/register"; // an old token must not block a new sign-in
  const sendToken = Boolean(auth?.token) && !signingIn;
  if (sendToken) headers.Authorization = `Bearer ${auth.token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    throw new ApiError("The server cannot be reached. Is Apache running?", 0);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && sendToken) {
      // The token expired or was rejected: sign out so the page does not keep sending it.
      if (Auth.get()?.token === auth.token) {
        Auth.clear();
        document.dispatchEvent(new CustomEvent("auth:expired"));
      }
      // Public pages (the catalogue) still work for a guest, so a read is tried once more without the token.
      if (method === "GET" && !Auth.get()) return api(method, path);
    }
    throw new ApiError(data?.error || `Request failed (${response.status})`, response.status);
  }
  return data;
}
