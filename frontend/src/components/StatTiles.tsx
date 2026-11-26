// Headline numbers. Median sits beside mean for time-to-close because a handful of months-old
// items skew the mean badly — the plan calls this out explicitly.

import type { Summary } from "../lib/metrics";
import { fmtDays, fmtInt } from "../lib/format";

function Tile(props: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="card p-4 flex flex-col gap-1">
      <span className="text-xs font-medium text-[var(--muted)] uppercase tracking-wide">{props.label}</span>
      <span className="text-2xl font-semibold tabular-nums" style={{ color: props.accent ?? "var(--fg)" }}>
        {props.value}
      </span>
      {props.sub && <span className="text-xs text-[var(--muted)]">{props.sub}</span>}
    </div>
  );
}

export function StatTiles(props: { summary: Summary }) {
  const s = props.summary;
  const closeSub =
    s.medianDaysToClose != null ? `median ${fmtDays(s.medianDaysToClose)}` : undefined;
  const approxNote = s.closeDateApprox > 0 ? `${s.closeDateApprox} approx. close dates` : undefined;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      <Tile label="Open" value={fmtInt(s.open)} accent="var(--open)" sub={`${fmtInt(s.total)} total`} />
      <Tile label="Closed" value={fmtInt(s.closed)} accent="var(--closed)" sub={approxNote} />
      <Tile label="Avg time to close" value={fmtDays(s.avgDaysToClose)} sub={closeSub} />
      <Tile label="Median time to close" value={fmtDays(s.medianDaysToClose)} />
      <Tile label="Avg age of open" value={fmtDays(s.avgAgeOpen)} accent="var(--open)" />
      <Tile
        label="Oldest open"
        value={s.oldestOpen ? fmtDays(s.oldestOpen.daysOpen) : "—"}
        sub={s.oldestOpen ? `#${s.oldestOpen.id}` : undefined}
      />
    </div>
  );
}
