// Refresh progress UI: the button label, a thin bar under the header, and the "finished" toast.

import { useEffect } from "react";
import type { RefreshJob } from "../types";
import { fmtInt } from "../lib/format";

export function refreshLabel(job: RefreshJob | null): string {
  if (job?.state !== "running") return "Refresh";
  switch (job.phase) {
    case "fetching":
      return job.total ? `Fetching ${fmtInt(job.done ?? 0)} / ${fmtInt(job.total)}` : "Fetching…";
    case "processing":
      return "Processing…";
    case "saving":
      return "Saving…";
    default:
      return "Querying ADO…";
  }
}

// Thin bar under the header: real percentage while fetching batches, indeterminate otherwise.
export function RefreshBar(props: { job: RefreshJob | null }) {
  const j = props.job;
  if (j?.state !== "running") return null;
  const pct = j.phase === "fetching" && j.total ? Math.round(((j.done ?? 0) / j.total) * 100) : null;
  return (
    <div
      className="h-1 w-full shrink-0 overflow-hidden bg-[var(--border)]"
      role="progressbar"
      aria-label="Refreshing from Azure DevOps"
      aria-valuenow={pct ?? undefined}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {pct != null ? (
        <div className="h-full bg-[var(--accent)] transition-[width] duration-500" style={{ width: `${pct}%` }} />
      ) : (
        <div className="h-full w-1/3 bg-[var(--accent)] beacon-indeterminate" />
      )}
    </div>
  );
}

export function finishMessage(job: RefreshJob): { ok: boolean; text: string } {
  if (job.state !== "done" || !job.summary) return { ok: false, text: job.error || "Refresh failed." };
  const s = job.summary;
  const secs = job.durationS != null ? ` in ${job.durationS < 10 ? job.durationS : Math.round(job.durationS)}s` : "";
  let text = `Pulled ${fmtInt(s.ticketCount)} tickets${secs}.`;
  if (s.since) {
    const since = new Date(s.since).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const parts = [`${fmtInt(s.added)} new`, `${fmtInt(s.closed)} closed`];
    if (s.removed) parts.push(`${fmtInt(s.removed)} removed`);
    text += ` ${parts.join(" · ")} since ${since}.`;
  }
  return { ok: true, text };
}

export function RefreshToast(props: { job: RefreshJob; onClose: () => void }) {
  const { ok, text } = finishMessage(props.job);
  const { onClose } = props;
  useEffect(() => {
    const t = setTimeout(onClose, ok ? 8000 : 15000);
    return () => clearTimeout(t);
  }, [ok, onClose]);
  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-50 max-w-sm card px-4 py-3 text-sm shadow-lg flex items-start gap-3 border-l-4"
      style={{ borderLeftColor: ok ? "var(--closed)" : "var(--open)" }}
    >
      <span className="flex-1">{text}</span>
      <button className="text-[var(--muted)] hover:opacity-80" onClick={onClose} aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
