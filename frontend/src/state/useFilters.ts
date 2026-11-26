// Filter state + timeframe preset math. Presets resolve to concrete from/to dates so the
// pure metrics layer never has to know about "last 30 days" — it only sees ISO dates.

import { useMemo, useState } from "react";
import type { Filters } from "../types";
import { bootData } from "./bootData";

export interface TimeframePreset {
  key: string;
  label: string;
  days?: number; // rolling window
  span?: "quarter" | "year"; // calendar-anchored
}

export const PRESETS: TimeframePreset[] = [
  { key: "all", label: "All time" },
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
  { key: "quarter", label: "This quarter", span: "quarter" },
  { key: "year", label: "This year", span: "year" },
  { key: "custom", label: "Custom range" },
];

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// Reference "now": the export freezes it to when the file was produced so a downloaded
// report's "last 30 days" stays stable; live mode uses the wall clock.
function referenceNow(): Date {
  const boot = bootData();
  if (boot?.exportedAt) {
    const d = new Date(boot.exportedAt);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

export function resolveTimeframe(key: string, now = referenceNow()): { from: string | null; to: string | null } {
  const preset = PRESETS.find((p) => p.key === key);
  if (!preset || key === "all" || key === "custom") return { from: null, to: null };
  const to = iso(now);
  if (preset.days) {
    const from = new Date(now);
    from.setDate(from.getDate() - preset.days);
    return { from: iso(from), to };
  }
  if (preset.span === "quarter") {
    const q = Math.floor(now.getMonth() / 3);
    return { from: iso(new Date(now.getFullYear(), q * 3, 1)), to };
  }
  if (preset.span === "year") {
    return { from: iso(new Date(now.getFullYear(), 0, 1)), to };
  }
  return { from: null, to: null };
}

export const defaultFilters = (): Filters => ({
  members: [],
  role: "created",
  timeframe: "all",
  from: null,
  to: null,
  dateDim: "created",
  typeToggle: "both",
  extraTypes: [],
  stateToggle: "both",
  search: "",
  products: [],
});

export interface FilterApi {
  filters: Filters;
  set: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  setTimeframe: (key: string) => void;
  setCustomRange: (from: string | null, to: string | null) => void;
  reset: () => void;
}

export function useFilters(): FilterApi {
  const boot = bootData();
  const [filters, setFilters] = useState<Filters>(() => ({
    ...defaultFilters(),
    ...(boot?.filters ?? {}),
  }));

  const api = useMemo<FilterApi>(
    () => ({
      filters,
      set: (key, value) => setFilters((f) => ({ ...f, [key]: value })),
      setTimeframe: (key) => {
        if (key === "custom") {
          setFilters((f) => ({ ...f, timeframe: "custom" }));
          return;
        }
        const { from, to } = resolveTimeframe(key);
        setFilters((f) => ({ ...f, timeframe: key, from, to }));
      },
      setCustomRange: (from, to) => setFilters((f) => ({ ...f, timeframe: "custom", from, to })),
      reset: () => setFilters(defaultFilters()),
    }),
    [filters]
  );

  return api;
}
