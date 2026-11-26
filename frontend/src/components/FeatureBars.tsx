// Stacked open/closed bars per feature area, sorted by volume. Unclassified is a real row,
// not hidden — so the classification coverage gap stays visible (the old app buried a 67%
// Unclassified rate). Click any row to drill into its tickets in a modal.

import { useState } from "react";
import type { FeatureRow } from "../lib/metrics";
import type { Settings, Ticket } from "../types";
import { fmtInt } from "../lib/format";
import { FeatureAreaModal } from "./FeatureAreaModal";

export function FeatureBars(props: { rows: FeatureRow[]; tickets: Ticket[]; settings: Settings }) {
  const { rows, tickets, settings } = props;
  const [selected, setSelected] = useState<string | null>(null);

  if (rows.length === 0) {
    return <div className="text-sm text-[var(--muted)] py-6 text-center">No tickets in the current slice.</div>;
  }
  const max = Math.max(...rows.map((r) => r.total), 1);

  return (
    <>
      <div className="flex flex-col gap-2">
        {rows.map((r) => (
          <button
            key={r.area}
            onClick={() => setSelected(r.area)}
            className="group flex items-center gap-3 text-sm w-full text-left rounded-md px-1 py-0.5 hover:bg-[var(--surface-2)] transition-colors"
          >
            <span className="w-44 shrink-0 truncate text-[var(--fg)] group-hover:text-[var(--primary)] transition-colors" title={r.area}>
              {r.area}
            </span>
            <div className="flex-1 h-5 rounded bg-[var(--surface-2)] overflow-hidden flex">
              <div
                className="h-full"
                style={{ width: `${(r.open / max) * 100}%`, background: "var(--open)" }}
                title={`${r.open} open`}
              />
              <div
                className="h-full"
                style={{ width: `${(r.closed / max) * 100}%`, background: "var(--closed)" }}
                title={`${r.closed} closed`}
              />
            </div>
            <span className="w-24 shrink-0 text-right tabular-nums text-[var(--muted)]">
              {fmtInt(r.total)}
              <span className="text-xs"> ({fmtInt(r.open)}/{fmtInt(r.closed)})</span>
            </span>
          </button>
        ))}
        <div className="flex items-center gap-4 text-xs text-[var(--muted)] mt-1">
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ background: "var(--open)" }} /> Open
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ background: "var(--closed)" }} /> Closed
          </span>
          <span className="ml-auto text-[10px]">Click any row to drill in</span>
        </div>
      </div>

      {selected && (
        <FeatureAreaModal
          area={selected}
          tickets={tickets}
          settings={settings}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
