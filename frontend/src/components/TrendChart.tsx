// Created vs closed over time, with net backlog as a line. This is the chart that was flat on
// zero in the sample (no dates in its data). Here it's driven by real created/closed dates.

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TrendPoint } from "../lib/metrics";

function labelBucket(b: string, grain: "week" | "month"): string {
  if (grain === "month") {
    const [y, m] = b.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  }
  return new Date(b).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function TrendChart(props: { points: TrendPoint[]; grain: "week" | "month" }) {
  if (props.points.length === 0) {
    return <div className="h-64 flex items-center justify-center text-sm text-[var(--muted)]">No dated tickets in range.</div>;
  }
  const data = props.points.map((p) => ({ ...p, label: labelBucket(p.bucket, props.grain) }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} stroke="var(--border)" />
          <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} stroke="var(--border)" allowDecimals={false} />
          <Tooltip
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--fg)" }}
            labelStyle={{ color: "var(--fg)" }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="created" name="Created" fill="var(--primary)" radius={[3, 3, 0, 0]} maxBarSize={28} />
          <Bar dataKey="closed" name="Closed" fill="var(--closed)" radius={[3, 3, 0, 0]} maxBarSize={28} />
          <Line dataKey="net" name="Net (backlog Δ)" stroke="var(--open)" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
