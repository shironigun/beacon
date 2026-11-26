// Per-person breakdown: created, closed, currently open, avg time to close. Answers
// "who closes defects/support" from ClosedBy. Rows are whoever appears in the filtered set,
// not just the configured roster — so devs receiving assignment show up too.
// The active role dimension (from the member filter) controls sort order and column highlight.

import { useState } from "react";
import type { MemberRow } from "../lib/metrics";
import type { RoleDim, Settings, Ticket } from "../types";
import { fmtDays, fmtInt } from "../lib/format";
import { MemberModal } from "./MemberModal";

function sortRows(rows: MemberRow[], role: RoleDim): MemberRow[] {
  const sorted = [...rows];
  if (role === "assigned") return sorted.sort((a, b) => b.open - a.open);
  if (role === "closed") return sorted.sort((a, b) => b.closed - a.closed);
  if (role === "created") return sorted.sort((a, b) => b.created - a.created);
  // "both" → total activity
  return sorted.sort((a, b) => (b.created + b.closed + b.open) - (a.created + a.closed + a.open));
}

export function MemberTable(props: { rows: MemberRow[]; role?: RoleDim; tickets?: Ticket[]; settings?: Settings }) {
  const role = props.role ?? "both";
  const rows = sortRows(props.rows, role);
  const [selected, setSelected] = useState<MemberRow | null>(null);

  const active = (col: "created" | "closed" | "open") => {
    const matches =
      (col === "created" && role === "created") ||
      (col === "closed" && role === "closed") ||
      (col === "open" && role === "assigned");
    return matches ? "text-[var(--primary)] font-semibold" : "text-[var(--muted)] font-medium";
  };

  if (rows.length === 0) {
    return <div className="text-sm text-[var(--muted)] py-6 text-center">No people in the current slice.</div>;
  }
  const canDrill = !!(props.tickets && props.settings);

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-[var(--border)]">
              <th className="py-2 pr-3 font-medium text-[var(--muted)]">Person</th>
              <th className={`py-2 px-3 text-right ${active("created")}`}>Created</th>
              <th className={`py-2 px-3 text-right ${active("closed")}`}>Closed</th>
              <th className={`py-2 px-3 text-right ${active("open")}`}>Open</th>
              <th className="py-2 pl-3 font-medium text-right text-[var(--muted)]">Avg to close</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.email ?? r.name}
                onClick={() => canDrill && setSelected(r)}
                className={`border-b border-[var(--border)]/50 hover:bg-[var(--surface-2)] ${canDrill ? "cursor-pointer" : ""}`}
              >
                <td className="py-2 pr-3 text-[var(--fg)] hover:text-[var(--primary)]">{r.name}</td>
                <td className={`py-2 px-3 text-right tabular-nums ${role === "created" ? "text-[var(--fg)]" : "text-[var(--muted)]"}`}>{fmtInt(r.created)}</td>
                <td className={`py-2 px-3 text-right tabular-nums ${role === "closed" ? "text-[var(--closed)]" : "text-[var(--muted)]"}`}>{fmtInt(r.closed)}</td>
                <td className={`py-2 px-3 text-right tabular-nums ${role === "assigned" ? "text-[var(--open)]" : "text-[var(--muted)]"}`}>{fmtInt(r.open)}</td>
                <td className="py-2 pl-3 text-right tabular-nums text-[var(--muted)]">{fmtDays(r.avgDaysToClose)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && props.tickets && props.settings && (
        <MemberModal
          member={selected}
          tickets={props.tickets}
          settings={props.settings}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
