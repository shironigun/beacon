// Drill-down modal for a single member. Shows all tickets where they appear as creator,
// assignee, or closer. Filters: role dimension, state, and search — concise because the
// member scope is already fixed.

import { useEffect, useMemo, useState } from "react";
import type { MemberRow } from "../lib/metrics";
import type { Settings, Ticket } from "../types";
import { TicketTable } from "./TicketTable";
import { Segmented } from "./ui";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";

function memberTickets(tickets: Ticket[], m: MemberRow): Ticket[] {
  const byEmail = m.email
    ? (e: string | null | undefined) => e === m.email
    : (e: string | null | undefined, n: string | null | undefined) => n === m.name;

  return tickets.filter((t) =>
    (m.email
      ? t.createdByEmail === m.email || t.assignedToEmail === m.email || t.closedByEmail === m.email
      : t.createdBy === m.name || t.assignedTo === m.name || t.closedBy === m.name)
  );
}

export function MemberModal(props: {
  member: MemberRow;
  tickets: Ticket[];
  settings: Settings;
  onClose: () => void;
}) {
  const { member, tickets, settings, onClose } = props;
  const [role, setRole] = useState<"any" | "created" | "assigned" | "closed">("any");
  const [stateToggle, setStateToggle] = useState<"both" | "open" | "closed">("both");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const allMemberTickets = useMemo(() => memberTickets(tickets, member), [tickets, member]);

  const filtered = useMemo(() => {
    let result = allMemberTickets;

    if (role !== "any") {
      result = result.filter((t) => {
        const email = member.email;
        if (role === "created") return email ? t.createdByEmail === email : t.createdBy === member.name;
        if (role === "assigned") return email ? t.assignedToEmail === email : t.assignedTo === member.name;
        if (role === "closed") return email ? t.closedByEmail === email : t.closedBy === member.name;
        return true;
      });
    }

    if (stateToggle === "open") result = result.filter((t) => t.isOpen);
    else if (stateToggle === "closed") result = result.filter((t) => !t.isOpen);

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) => String(t.id).includes(q) || t.title.toLowerCase().includes(q) || t.featureArea.toLowerCase().includes(q)
      );
    }

    return result;
  }, [allMemberTickets, role, stateToggle, search, member]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-[min(80rem,96vw)] max-h-[90vh] flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden">

        {/* Header */}
        <header className="flex items-center justify-between gap-3 px-5 py-3 border-b border-[var(--border)] shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-[var(--fg)] truncate">{member.name}</h2>
            <p className="text-xs text-[var(--muted)]">
              {allMemberTickets.length.toLocaleString()} tickets · created {member.created} · closed {member.closed} · open {member.open}
            </p>
          </div>
          <div className="relative shrink-0">
            <SearchIcon sx={{ fontSize: 16 }} className="text-[var(--muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              className="text-sm pl-8 pr-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] w-56"
              placeholder="ID, title, area…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button onClick={onClose} className="text-[var(--muted)] hover:text-[var(--fg)] flex items-center shrink-0" title="Close">
            <CloseIcon fontSize="small" />
          </button>
        </header>

        {/* Focused filters */}
        <div className="flex items-center gap-4 px-5 py-2.5 border-b border-[var(--border)] shrink-0 flex-wrap">
          <Segmented
            value={role}
            onChange={(v) => setRole(v as typeof role)}
            options={[
              { value: "any", label: "Any role" },
              { value: "created", label: "Created" },
              { value: "assigned", label: "Assigned" },
              { value: "closed", label: "Closed" },
            ]}
          />
          <Segmented
            value={stateToggle}
            onChange={(v) => setStateToggle(v as typeof stateToggle)}
            options={[
              { value: "both", label: "All" },
              { value: "open", label: "Open" },
              { value: "closed", label: "Closed" },
            ]}
          />
          <span className="ml-auto text-xs text-[var(--muted)]">
            {filtered.length.toLocaleString()} of {allMemberTickets.length.toLocaleString()} tickets
          </span>
        </div>

        {/* Table */}
        <div className="flex-1 min-h-0 px-5 py-3 flex flex-col">
          <TicketTable tickets={filtered} settings={settings} fill />
        </div>
      </div>
    </div>
  );
}
