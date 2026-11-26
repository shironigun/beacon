// Thin fetch wrapper for the Python service. Never called in export mode.
// Auth: a JWT (from /api/auth/login) is stored in localStorage and sent as a Bearer header on
// every request. A 401 clears it and broadcasts "beacon-auth-expired" so the app shows login.

import type { AdoStatus, AiResult, RefreshJob, RefreshSummary, Settings, Snapshot, UsageReport } from "../types";

// VITE_API_BASE: set at build time to the backend origin (e.g. https://beacon-api.azurewebsites.net).
// Empty (default) = same-origin, which works for local single-process mode and Vite dev proxy.
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";

export interface AuthUser {
  username: string;
  role: string;
  isAdmin: boolean;
}

const TOKEN_KEY = "beacon-jwt";
export const authToken = {
  get: () => (typeof localStorage !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

function headers(extra?: Record<string, string>): Record<string, string> {
  const h: Record<string, string> = { ...(extra ?? {}) };
  const t = authToken.get();
  if (t) h["Authorization"] = `Bearer ${t}`;
  return h;
}

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) {
    if (res.status === 401) {
      authToken.clear();
      if (typeof window !== "undefined") window.dispatchEvent(new Event("beacon-auth-expired"));
    }
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

type UserList = { users: { username: string; role: string }[] };

export const api = {
  // ---- auth ----
  login: (username: string, password: string) =>
    fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password }),
    })
      .then((r) => j<{ token: string; user: AuthUser }>(r))
      .then((d) => {
        authToken.set(d.token);
        return d.user;
      }),
  me: () => fetch(`${API_BASE}/api/auth/me`, { headers: headers() }).then((r) => j<AuthUser>(r)),
  logout: () => authToken.clear(),

  // ---- users (admin) ----
  listUsers: () => fetch(`${API_BASE}/api/users`, { headers: headers() }).then((r) => j<UserList>(r)),
  createUser: (username: string, password: string, role: string) =>
    fetch(`${API_BASE}/api/users`, {
      method: "POST",
      headers: headers({ "content-type": "application/json" }),
      body: JSON.stringify({ username, password, role }),
    }).then((r) => j<UserList>(r)),
  deleteUser: (username: string) =>
    fetch(`${API_BASE}/api/users/${encodeURIComponent(username)}`, { method: "DELETE", headers: headers() }).then((r) => j<UserList>(r)),
  resetPassword: (username: string, password: string) =>
    fetch(`${API_BASE}/api/users/${encodeURIComponent(username)}/password`, {
      method: "POST",
      headers: headers({ "content-type": "application/json" }),
      body: JSON.stringify({ password }),
    }).then((r) => j<{ ok: boolean }>(r)),

  usage: () => fetch(`${API_BASE}/api/usage`, { headers: headers() }).then((r) => j<UsageReport>(r)),

  // ---- data ----
  getSettings: () => fetch(`${API_BASE}/api/settings`, { headers: headers() }).then((r) => j<Settings>(r)),

  putSettings: (s: Settings) =>
    fetch(`${API_BASE}/api/settings`, {
      method: "PUT",
      headers: headers({ "content-type": "application/json" }),
      body: JSON.stringify(s),
    }).then((r) => j<Settings>(r)),

  testConnection: () =>
    fetch(`${API_BASE}/api/test-connection`, { method: "POST", headers: headers() }).then((r) =>
      j<{ ok: boolean; count?: number; detail?: string }>(r)
    ),

  // Starts (or joins) the background refresh and tells useRefreshJob to poll fast.
  startRefresh: () =>
    fetch(`${API_BASE}/api/refresh`, { method: "POST", headers: headers() })
      .then((r) => j<RefreshJob>(r))
      .then((job) => {
        window.dispatchEvent(new Event("beacon-refresh-started"));
        return job;
      }),

  refreshStatus: () => fetch(`${API_BASE}/api/refresh/status`, { headers: headers() }).then((r) => j<RefreshJob>(r)),

  // Start a refresh and wait for it to finish (Settings panel). Throws with the job's error.
  refresh: async (): Promise<RefreshSummary> => {
    let job = await api.startRefresh();
    while (job.state === "running") {
      await new Promise((res) => setTimeout(res, 1000));
      job = await api.refreshStatus();
    }
    if (job.state !== "done" || !job.summary) throw new Error(job.error || "Refresh failed.");
    return job.summary;
  },

  status: () => fetch(`${API_BASE}/api/status`, { headers: headers() }).then((r) => j<AdoStatus>(r)),

  getSnapshot: () => fetch(`${API_BASE}/api/snapshot`, { headers: headers() }).then((r) => j<Snapshot>(r)),

  checkAiKey: () =>
    fetch(`${API_BASE}/api/ai/check-key`, { headers: headers() }).then((r) =>
      j<{ ok: boolean; provider: string; model?: string; error?: string }>(r)
    ),

  analyze: (ticketIds: number[]) =>
    fetch(`${API_BASE}/api/ai/analyze`, {
      method: "POST",
      headers: headers({ "content-type": "application/json" }),
      body: JSON.stringify({ ticketIds }),
    }).then((r) => j<AiResult>(r)),

  export: (body: unknown) =>
    fetch(`${API_BASE}/api/export`, {
      method: "POST",
      headers: headers({ "content-type": "application/json" }),
      body: JSON.stringify(body),
    }).then((r) => {
      if (!r.ok) throw new Error("Export failed");
      return r.text();
    }),
};
