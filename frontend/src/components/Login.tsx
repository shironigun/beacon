// Login screen shown when there's no valid session. Posts credentials to /api/auth/login,
// which returns a JWT (stored by api.login) and the user's role.

import { useState } from "react";
import { api, type AuthUser } from "../lib/api";
import { Button, inputClass } from "./ui";
import InsightsIcon from "@mui/icons-material/Insights";

export function Login(props: { onLoggedIn: (u: AuthUser) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const user = await api.login(username.trim(), password);
      props.onLoggedIn(user);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-full flex items-center justify-center px-4 bg-[var(--bg)]">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <InsightsIcon style={{ color: "var(--primary)" }} />
          <div>
            <h1 className="text-lg font-semibold text-[var(--fg)]">Beacon</h1>
            <p className="text-xs text-[var(--muted)]">Sign in to continue</p>
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[var(--muted)]">Username</span>
          <input className={inputClass()} value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[var(--muted)]">Password</span>
          <input
            type="password"
            className={inputClass()}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>

        {err && <p className="text-sm text-[var(--open)]">{err}</p>}

        <Button variant="primary" type="submit" disabled={busy || !username || !password} className="justify-center">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
