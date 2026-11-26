// Data-health UI: a freshness badge that is always visible, and a banner when ADO is failing or
// the PAT is expired / about to expire. The old snapshot stays on screen; these just make sure
// nobody reads stale numbers as current.

import type { AdoStatus } from "../types";
import { Button } from "./ui";

const STALE_AFTER_HOURS = 24;
const EXPIRY_WARN_DAYS = 7;
const DAY_MS = 86_400_000;

export interface Health {
  error: string | null; // ADO currently failing (shared, from the server)
  expiresOn: string | null; // YYYY-MM-DD
  daysLeft: number | null; // whole days until expiry; negative = expired
  expired: boolean;
  expiringSoon: boolean;
  stale: boolean; // numbers may not match ADO
}

// Days from today until a YYYY-MM-DD date, in local time. The token works through its expiry day.
export function daysUntil(ymd: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const target = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / DAY_MS);
}

export function assessHealth(status: AdoStatus | null, patExpiresOn: string | undefined, generatedAt: string | undefined, now = new Date()): Health {
  const expiresOn = patExpiresOn?.trim() || null;
  const daysLeft = expiresOn ? daysUntil(expiresOn, now) : null;
  const expired = daysLeft != null && daysLeft < 0;
  const expiringSoon = daysLeft != null && !expired && daysLeft <= EXPIRY_WARN_DAYS;
  const ageHours = generatedAt ? (now.getTime() - new Date(generatedAt).getTime()) / 3_600_000 : 0;
  const error = status?.lastError ?? null;
  return { error, expiresOn, daysLeft, expired, expiringSoon, stale: !!error || expired || ageHours > STALE_AFTER_HOURS };
}

function ago(iso: string, now = new Date()): string {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  return hrs < 48 ? `${hrs}h ago` : `${Math.round(hrs / 24)}d ago`;
}

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const fmtDay = (ymd: string) =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function FreshnessBadge(props: { generatedAt: string; stale: boolean }) {
  const color = props.stale ? "var(--open)" : "var(--closed)";
  return (
    <span
      className="text-xs whitespace-nowrap inline-flex items-center gap-1.5"
      title={props.stale ? "These numbers may not match Azure DevOps right now" : "Pulled from Azure DevOps"}
    >
      <span className="w-2 h-2 rounded-full" style={{ background: color }} />
      <span className="text-[var(--muted)]">Data as of {fmtWhen(props.generatedAt)} ({ago(props.generatedAt)})</span>
      {props.stale && <span style={{ color }} className="font-medium">· may be out of date</span>}
    </span>
  );
}

export function HealthBanner(props: { health: Health; isAdmin: boolean; onSettings: () => void }) {
  const h = props.health;
  let tone: "error" | "warn";
  let text: string;
  if (h.error) {
    tone = "error";
    text = `Can't refresh from Azure DevOps: ${h.error}`;
  } else if (h.expired) {
    tone = "error";
    text = `The Azure DevOps token expired on ${fmtDay(h.expiresOn!)}. Numbers shown may be out of date.`;
  } else if (h.expiringSoon && props.isAdmin) {
    tone = "warn";
    text = `The Azure DevOps token expires ${h.daysLeft === 0 ? "today" : `in ${h.daysLeft} day${h.daysLeft === 1 ? "" : "s"}`} (${fmtDay(h.expiresOn!)}). Create a new PAT and paste it in Settings.`;
  } else {
    return null;
  }
  const color = tone === "error" ? "var(--open)" : "#d97706";
  return (
    <div
      role="alert"
      className="shrink-0 px-4 py-2 flex items-center gap-3 text-sm border-b border-[var(--border)]"
      style={{ background: `color-mix(in srgb, ${color} 10%, transparent)` }}
    >
      <span className="flex-1">
        <strong style={{ color }}>{tone === "error" ? "Data may be stale." : "Token expiring."}</strong> {text}
        {tone === "error" && !props.isAdmin && " Ask an admin to update the Azure DevOps token."}
      </span>
      {props.isAdmin && <Button onClick={props.onSettings}>Update token</Button>}
    </div>
  );
}
