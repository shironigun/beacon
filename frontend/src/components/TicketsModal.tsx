// A modal listing a set of tickets with the relevant details. Used when drilling into an AI
// theme ("show me the tickets behind this theme").

import { useEffect } from "react";
import type { Settings, Ticket } from "../types";
import { adoWorkItemUrl } from "../lib/wiql";
import { fmtDate, fmtDays } from "../lib/format";
import CloseIcon from "@mui/icons-material/Close";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

export function TicketsModal(props: { title: string; subtitle?: string; tickets: Ticket[]; settings: Settings; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [props]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={props.onClose} />
      <div className="relative w-[min(64rem,96vw)] max-h-[85vh] flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <header className="flex items-start justify-between gap-3 px-5 py-3 border-b border-[var(--border)]">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--fg)] truncate">{props.title}</h2>
            <p className="text-xs text-[var(--muted)]">
              {props.subtitle ? `${props.subtitle} · ` : ""}
              {props.tickets.length.toLocaleString()} ticket{props.tickets.length === 1 ? "" : "s"}
            </p>
          </div>
          <button onClick={props.onClose} className="text-[var(--muted)] hover:text-[var(--fg)] flex items-center" title="Close">
            <CloseIcon fontSize="small" />
          </button>
        </header>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[var(--surface)]">
              <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
                <th className="py-2 px-3 font-medium">ID</th>
                <th className="py-2 px-3 font-medium">Title</th>
                <th className="py-2 px-3 font-medium">Type</th>
                <th className="py-2 px-3 font-medium">State</th>
                <th className="py-2 px-3 font-medium">Created by</th>
                <th className="py-2 px-3 font-medium">Assigned</th>
                <th className="py-2 px-3 font-medium">Created</th>
                <th className="py-2 px-3 font-medium text-right">Age / close</th>
              </tr>
            </thead>
            <tbody>
              {props.tickets.map((t) => (
                <tr key={t.id} className="border-b border-[var(--border)]/40 hover:bg-[var(--surface-2)]">
                  <td className="py-1.5 px-3">
                    <a
                      href={adoWorkItemUrl(props.settings, t.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--primary)] hover:underline tabular-nums inline-flex items-center gap-0.5"
                    >
                      {t.id}
                      <OpenInNewIcon sx={{ fontSize: 12 }} />
                    </a>
                  </td>
                  <td className="py-1.5 px-3 max-w-[26rem] truncate text-[var(--fg)]" title={t.title}>
                    {t.title}
                  </td>
                  <td className="py-1.5 px-3 text-[var(--muted)]">{t.type}</td>
                  <td className="py-1.5 px-3">
                    <span style={{ color: t.isOpen ? "var(--open)" : "var(--closed)" }}>{t.state}</span>
                  </td>
                  <td className="py-1.5 px-3 text-[var(--muted)]">{t.createdBy ?? "—"}</td>
                  <td className="py-1.5 px-3 text-[var(--muted)]">{t.assignedTo ?? "—"}</td>
                  <td className="py-1.5 px-3 text-[var(--muted)] whitespace-nowrap">{fmtDate(t.createdDate)}</td>
                  <td className="py-1.5 px-3 text-right tabular-nums text-[var(--muted)]">
                    {t.isOpen ? `${fmtDays(t.daysOpen)} open` : `${fmtDays(t.daysToClose)} to close`}
                  </td>
                </tr>
              ))}
              {props.tickets.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-[var(--muted)]">
                    None of these tickets are in the current view.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
