// Landing + sign-in. VITE_DEMO decides what it offers:
//   off  - sign in only (a team's own deployment)
//   on   - sign in, plus "Explore the demo"
//   only - the demo only (a public showcase with no backend)

import { useState } from "react";
import { api, type AuthUser } from "../lib/api";
import { enterDemo } from "../state/bootData";
import { Button, inputClass } from "./ui";
import InsightsIcon from "@mui/icons-material/Insights";
import BarChartIcon from "@mui/icons-material/BarChart";
import SearchIcon from "@mui/icons-material/Search";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import IosShareIcon from "@mui/icons-material/IosShare";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";

const FEATURES = [
  { Icon: BarChartIcon, text: "Live numbers from your Azure DevOps board: open vs closed, time to close, backlog age." },
  { Icon: SearchIcon, text: "Drill into any person, feature area or product in one click." },
  { Icon: AutoAwesomeIcon, text: "AI summaries of themes, risks and wins in plain words." },
  { Icon: IosShareIcon, text: "Share an offline HTML report with your filters built in." },
];

export function Login(props: { onLoggedIn: (u: AuthUser) => void; demo?: "off" | "on" | "only" }) {
  const demo = props.demo ?? "off";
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

  const pitch = (
    <div className="flex flex-col gap-6 max-w-lg">
      <div className="flex items-center gap-2">
        <InsightsIcon style={{ color: "var(--primary)", fontSize: 32 }} />
        <span className="text-2xl font-semibold text-[var(--fg)]">Beacon</span>
      </div>
      <div>
        <h1 className="text-3xl sm:text-4xl font-semibold leading-tight text-[var(--fg)]">
          See how your support team is really doing.
        </h1>
        <p className="mt-3 text-base text-[var(--muted)] leading-relaxed">
          Beacon turns an Azure DevOps support board into a live team dashboard, so you spend
          meetings on decisions instead of building spreadsheets.
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {FEATURES.map(({ Icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-sm text-[var(--fg)]">
            <span className="mt-0.5 rounded-md p-1" style={{ background: "color-mix(in srgb, var(--primary) 12%, transparent)", color: "var(--primary)" }}>
              <Icon sx={{ fontSize: 18 }} />
            </span>
            {text}
          </li>
        ))}
      </ul>
      {demo !== "off" && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <Button variant="primary" onClick={enterDemo} className="justify-center px-5 py-2.5 text-base">
            <PlayArrowIcon fontSize="small" /> Explore the demo
          </Button>
          <span className="text-xs text-[var(--muted)]">Sample data, no sign-up. Includes a guided tour.</span>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-full bg-[var(--bg)] flex items-center justify-center px-4 py-10">
      <div className={`w-full max-w-5xl grid gap-10 items-center ${demo === "only" ? "" : "md:grid-cols-[1.2fr_1fr]"}`}>
        <div className={demo === "only" ? "flex justify-center" : ""}>{pitch}</div>

        {demo !== "only" && (
          <form onSubmit={submit} className="w-full max-w-sm justify-self-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[var(--fg)]">Sign in to your workspace</h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">Your Beacon admin creates accounts.</p>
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

            {err && <p className="text-sm text-[var(--open)]" role="alert">{err}</p>}

            <Button variant="primary" type="submit" disabled={busy || !username || !password} className="justify-center">
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
