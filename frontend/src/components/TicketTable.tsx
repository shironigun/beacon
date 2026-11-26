// Detail view — sortable, paginated ticket table with #id deep-links to ADO. Sorting applies to
// the ENTIRE filtered set (not just the visible page); pagination then slices the sorted list.

import { useEffect, useMemo, useState } from "react";
import type { Settings, Ticket } from "../types";
import { adoWorkItemUrl } from "../lib/wiql";
import { fmtDate, fmtDays } from "../lib/format";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import FirstPageIcon from "@mui/icons-material/FirstPage";
import LastPageIcon from "@mui/icons-material/LastPage";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import { Select } from "./Select";

type SortKey = "id" | "title" | "type" | "state" | "featureArea" | "createdBy" | "assignedTo" | "createdDate" | "daysOpen" | "daysToClose";
const PAGE_SIZES = [15, 30, 50, 75, 100];

export function TicketTable(props: { tickets: Ticket[]; settings: Settings; fill?: boolean }) {
  const [sort, setSort] = useState<SortKey>("createdDate");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(30);
  const [page, setPage] = useState(0);

  // Sort the FULL set, every time — pagination is purely a view over the sorted result.
  const sorted = useMemo(() => {
    const arr = [...props.tickets];
    arr.sort((a, b) => {
      const av = a[sort] as string | number | null;
      const bv = b[sort] as string | number | null;
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return dir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [props.tickets, sort, dir]);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages - 1); // clamp when the set shrinks (filters change)

  // Jump back to the first page whenever the data, sort, or page size changes.
  useEffect(() => {
    setPage(0);
  }, [props.tickets, sort, dir, pageSize]);

  const start = current * pageSize;
  const shown = sorted.slice(start, start + pageSize);

  const TEXT_KEYS: SortKey[] = ["title", "type", "state", "featureArea", "createdBy", "assignedTo"];
  const th = (key: SortKey, label: string, align = "left") => (
    <th
      className={`py-2 px-2 font-medium cursor-pointer select-none text-${align} hover:text-[var(--fg)]`}
      onClick={() => {
        if (sort === key) setDir((d) => (d === "asc" ? "desc" : "asc"));
        else {
          setSort(key);
          setDir(TEXT_KEYS.includes(key) ? "asc" : "desc");
        }
      }}
    >
      <span className="inline-flex items-center gap-0.5">
        {label}
        {sort === key &&
          (dir === "asc" ? <ArrowUpwardIcon sx={{ fontSize: 13 }} /> : <ArrowDownwardIcon sx={{ fontSize: 13 }} />)}
      </span>
    </th>
  );

  const pageBtn =
    "p-1 rounded hover:bg-[var(--surface-2)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center text-[var(--fg)]";

  return (
    <div className={props.fill ? "flex flex-col flex-1 min-h-0" : ""}>
      <div className={props.fill ? "flex-1 min-h-0 overflow-auto" : "overflow-x-auto"}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
              {th("id", "ID")}
              {th("title", "Title")}
              {th("type", "Type")}
              {th("state", "State")}
              {th("featureArea", "Feature area")}
              {th("createdBy", "Created by")}
              {th("assignedTo", "Assigned")}
              {th("createdDate", "Created")}
              {th("daysToClose", "To close", "right")}
              {th("daysOpen", "Age", "right")}
            </tr>
          </thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.id} className="border-b border-[var(--border)]/40 hover:bg-[var(--surface-2)]">
                <td className="py-1.5 px-2">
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
                <td className="py-1.5 px-2 max-w-[28rem] truncate text-[var(--fg)]" title={t.title}>
                  {t.title}
                </td>
                <td className="py-1.5 px-2 text-[var(--muted)]">{t.type}</td>
                <td className="py-1.5 px-2">
                  <span style={{ color: t.isOpen ? "var(--open)" : "var(--closed)" }}>{t.state}</span>
                </td>
                <td className="py-1.5 px-2 text-[var(--muted)]">{t.featureArea}</td>
                <td className="py-1.5 px-2 text-[var(--muted)]">{t.createdBy ?? "—"}</td>
                <td className="py-1.5 px-2 text-[var(--muted)]">{t.assignedTo ?? "—"}</td>
                <td className="py-1.5 px-2 text-[var(--muted)] whitespace-nowrap">{fmtDate(t.createdDate)}</td>
                <td className="py-1.5 px-2 text-right tabular-nums text-[var(--muted)]">
                  {t.isOpen ? "—" : fmtDays(t.daysToClose)}
                </td>
                <td className="py-1.5 px-2 text-right tabular-nums text-[var(--muted)]">
                  {t.isOpen ? fmtDays(t.daysOpen) : "—"}
                </td>
              </tr>
            ))}
            {total === 0 && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-[var(--muted)]">
                  No tickets in the current slice.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className={`${props.fill ? "shrink-0" : "mt-3"} border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3 px-1 py-2.5 text-sm`}>
        <div className="flex items-center gap-2 text-[var(--muted)]">
          <span>Rows per page</span>
          <Select
            up
            value={String(pageSize)}
            onChange={(v) => setPageSize(Number(v))}
            minWidth="4.5rem"
            options={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
          />
        </div>

        <div className="flex items-center gap-3 text-[var(--muted)]">
          <span className="tabular-nums">
            {total === 0 ? "0" : `${(start + 1).toLocaleString()}–${Math.min(start + pageSize, total).toLocaleString()}`} of{" "}
            {total.toLocaleString()}
          </span>
          <div className="flex items-center gap-1">
            <button className={pageBtn} onClick={() => setPage(0)} disabled={current === 0} title="First page">
              <FirstPageIcon fontSize="small" />
            </button>
            <button className={pageBtn} onClick={() => setPage(current - 1)} disabled={current === 0} title="Previous page">
              <NavigateBeforeIcon fontSize="small" />
            </button>
            <span className="tabular-nums px-1">
              {current + 1} / {totalPages}
            </span>
            <button className={pageBtn} onClick={() => setPage(current + 1)} disabled={current >= totalPages - 1} title="Next page">
              <NavigateNextIcon fontSize="small" />
            </button>
            <button className={pageBtn} onClick={() => setPage(totalPages - 1)} disabled={current >= totalPages - 1} title="Last page">
              <LastPageIcon fontSize="small" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
