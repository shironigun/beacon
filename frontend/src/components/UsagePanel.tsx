// Admin-only AI usage log: totals + recent runs (tokens, estimated cost, who ran it).

import { useEffect, useState } from "react";
import type { UsageReport } from "../types";
import { api } from "../lib/api";

const fmt = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString());

export function UsagePanel() {
  const [data, setData] = useState<UsageReport | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.usage().then(setData).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);

  if (err) return <p className="text-sm text-[var(--open)]">{err}</p>;
  if (!data) return <p className="text-sm text-[var(--muted)]">Loading usage…</p>;

  const t = data.totals;
  const tiles = [
    { label: "Runs", value: fmt(t.runs) },
    { label: "Input tokens", value: fmt(t.inputTokens) },
    { label: "Output tokens", value: fmt(t.outputTokens) },
    { label: "Est. cost", value: `≈ $${(t.estCostUsd ?? 0).toFixed(2)}` },
  ];

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {tiles.map((x) => (
          <div key={x.label} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="text-xs text-[var(--muted)]">{x.label}</div>
            <div className="text-lg font-semibold text-[var(--fg)] tabular-nums">{x.value}</div>
          </div>
        ))}
      </div>

      {data.entries.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No AI runs recorded yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
                <th className="py-2 px-3 font-medium">When</th>
                <th className="py-2 px-3 font-medium">User</th>
                <th className="py-2 px-3 font-medium">Model</th>
                <th className="py-2 px-3 font-medium text-right">Tickets</th>
                <th className="py-2 px-3 font-medium text-right">In</th>
                <th className="py-2 px-3 font-medium text-right">Out</th>
                <th className="py-2 px-3 font-medium text-right">Est. $</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e, i) => (
                <tr key={i} className="border-b border-[var(--border)]/40">
                  <td className="py-1.5 px-3 whitespace-nowrap text-[var(--muted)]">{new Date(e.ts).toLocaleString("en-US")}</td>
                  <td className="py-1.5 px-3 text-[var(--fg)]">{e.user ?? "—"}</td>
                  <td className="py-1.5 px-3 text-[var(--muted)]">{e.model}</td>
                  <td className="py-1.5 px-3 text-right tabular-nums">{fmt(e.tickets)}</td>
                  <td className="py-1.5 px-3 text-right tabular-nums text-[var(--muted)]">{fmt(e.inputTokens)}</td>
                  <td className="py-1.5 px-3 text-right tabular-nums text-[var(--muted)]">{fmt(e.outputTokens)}</td>
                  <td className="py-1.5 px-3 text-right tabular-nums text-[var(--muted)]">
                    {e.estCostUsd == null ? "—" : `≈ ${e.estCostUsd.toFixed(4)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
