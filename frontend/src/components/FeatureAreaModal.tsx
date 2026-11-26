// Drill-down modal for a single feature area. Embeds the same FilterBar used on the main
// dashboard, but the filter state is local — changes here never affect the main view.

import { useEffect, useMemo } from "react";
import type { Settings, Ticket } from "../types";
import { useFilters } from "../state/useFilters";
import { applyFilters } from "../lib/metrics";
import { FilterBar } from "./FilterBar";
import { TicketTable } from "./TicketTable";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";

export function FeatureAreaModal(props: {
  area: string;
  tickets: Ticket[];
  settings: Settings;
  onClose: () => void;
}) {
  const { area, tickets, settings, onClose } = props;
  const localFapi = useFilters();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    // Prevent the page behind the modal from scrolling while it's open.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const areaTickets = useMemo(
    () => tickets.filter((t) => t.featureArea === area),
    [tickets, area]
  );

  const filtered = useMemo(
    () => applyFilters(areaTickets, localFapi.filters, settings),
    [areaTickets, localFapi.filters, settings]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-[min(80rem,96vw)] max-h-[90vh] flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden">

        {/* Header */}
        <header className="flex items-center justify-between gap-3 px-5 py-3 border-b border-[var(--border)] shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-[var(--fg)] truncate">{area}</h2>
            <p className="text-xs text-[var(--muted)]">Feature area · {areaTickets.length.toLocaleString()} tickets total</p>
          </div>
          {/* Search — mirrors its position in the main dashboard */}
          <div className="relative shrink-0">
            <SearchIcon sx={{ fontSize: 16 }} className="text-[var(--muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              className="text-sm pl-8 pr-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] w-72"
              placeholder="ID · title · person · feature area"
              value={localFapi.filters.search}
              onChange={(e) => localFapi.set("search", e.target.value)}
            />
          </div>
          <button onClick={onClose} className="text-[var(--muted)] hover:text-[var(--fg)] flex items-center shrink-0" title="Close">
            <CloseIcon fontSize="small" />
          </button>
        </header>

        {/* FilterBar sits outside the table scroll so it never scrolls away */}
        <FilterBar
          fapi={localFapi}
          settings={settings}
          showing={filtered.length}
          total={areaTickets.length}
        />

        {/* Table + pagination: fill=true makes the table scroll internally,
            pagination pinned to the bottom of this flex-1 container */}
        <div className="flex-1 min-h-0 px-5 py-3 flex flex-col">
          <TicketTable tickets={filtered} settings={settings} fill />
        </div>
      </div>
    </div>
  );
}
