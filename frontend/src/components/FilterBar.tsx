// Compact filter bar. The controls live inside a popover behind a "Filters" button; the bar
// itself shows only the *applied* filters as removable chips. Everything still applies live —
// changing a control instantly recomputes the dashboard and updates the chips.

import { useEffect, useRef, useState } from "react";
import type { Filters, Settings } from "../types";
import type { FilterApi } from "../state/useFilters";
import { PRESETS } from "../state/useFilters";
import { Field, inputClass, Segmented } from "./ui";
import { MultiSelect } from "./MultiSelect";
import { Select } from "./Select";
import ArrowRightAltIcon from "@mui/icons-material/ArrowRightAlt";
import FilterListIcon from "@mui/icons-material/FilterList";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";

interface Chip {
  field: string;
  value: string;
  onRemove: () => void;
  search?: boolean;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ROLE_LABEL: Record<string, string> = {
  created: "Created by",
  assigned: "Assigned to",
  closed: "Closed by",
  both: "Involving",
};

function buildChips(f: Filters, settings: Settings, fapi: FilterApi): Chip[] {
  const chips: Chip[] = [];

  const allProductNames = settings.products?.map((p) => p.name) ?? [];
  if (f.products.length > 0 && f.products.length < allProductNames.length) {
    const value = f.products.length === 1 ? f.products[0] : `${f.products.length} products`;
    chips.push({ field: "Product", value, onRemove: () => fapi.set("products", []) });
  }

  if (f.members.length) {
    const value =
      f.members.length === 1
        ? settings.roster.find((m) => m.email === f.members[0])?.name ?? f.members[0]
        : `${f.members.length} people`;
    chips.push({ field: ROLE_LABEL[f.role], value, onRemove: () => fapi.set("members", []) });
  }

  if (f.timeframe !== "all") {
    const preset = PRESETS.find((p) => p.key === f.timeframe);
    const value = preset && f.timeframe !== "custom" ? preset.label : `${f.from ?? "…"} → ${f.to ?? "…"}`;
    const field = f.dateDim === "closed" ? "Closed in" : f.dateDim === "both" ? "Created/closed in" : "Created in";
    chips.push({ field, value, onRemove: () => fapi.setTimeframe("all") });
  }

  if (f.typeToggle !== "both") {
    chips.push({ field: "Type", value: cap(f.typeToggle), onRemove: () => fapi.set("typeToggle", "both") });
  }

  for (const t of f.extraTypes) {
    chips.push({ field: "Include", value: t, onRemove: () => fapi.set("extraTypes", f.extraTypes.filter((x) => x !== t)) });
  }

  if (f.stateToggle !== "both") {
    chips.push({ field: "State", value: cap(f.stateToggle), onRemove: () => fapi.set("stateToggle", "both") });
  }

  if (f.search.trim()) {
    chips.push({ field: "Search", value: f.search.trim(), onRemove: () => fapi.set("search", ""), search: true });
  }

  return chips;
}

export function FilterBar(props: { fapi: FilterApi; settings: Settings; showing: number; total: number; sticky?: boolean }) {
  const { fapi, settings } = props;
  const f = fapi.filters;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const chips = buildChips(f, settings, fapi);
  const memberOptions = settings.roster.map((m) => ({ value: m.email, label: m.name }));
  const productOptions = (settings.products ?? []).map((p) => ({ value: p.name, label: p.name }));
  const coreTypes = new Set([...settings.defectTypes, ...settings.supportTypes]);
  const extraTypeOptions = (settings.workItemTypes ?? []).filter((t) => !coreTypes.has(t));

  const isSticky = props.sticky !== false;

  return (
    <div data-tour="filters" className={`${isSticky ? "sticky top-0 z-20 bg-[var(--bg)]/95 backdrop-blur" : "bg-[var(--surface-2)]"} border-b border-[var(--border)]`}>
      <div className="w-full px-4 py-2.5 flex items-center gap-3">
        {/* Filters trigger + popover */}
        <div className="relative shrink-0" ref={ref}>
          <button
            onClick={() => setOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-sm font-medium transition-colors ${
              chips.length
                ? "border-[var(--primary)] text-[var(--primary)] bg-[var(--primary)]/5"
                : "border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-2)]"
            }`}
          >
            <FilterListIcon fontSize="small" />
            Filters
            {chips.length > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] text-[11px] font-semibold">
                {chips.length}
              </span>
            )}
          </button>

          {open && (
            <FilterPopover
              fapi={fapi}
              settings={settings}
              memberOptions={memberOptions}
              productOptions={productOptions}
              extraTypeOptions={extraTypeOptions}
            />
          )}
        </div>

        {/* Applied-filter chips */}
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          {chips.length === 0 && <span className="text-xs text-[var(--muted)]">No filters applied · all tickets</span>}
          {chips.map((c, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-xs pl-2.5 pr-1 py-1"
            >
              {c.search && <SearchIcon sx={{ fontSize: 13 }} className="text-[var(--muted)]" />}
              <span className="text-[var(--muted)]">{c.field}:</span>
              <span className="text-[var(--fg)] font-medium max-w-[16rem] truncate">{c.value}</span>
              <button onClick={c.onRemove} className="flex items-center text-[var(--muted)] hover:text-[var(--open)]" title="Remove filter">
                <CloseIcon sx={{ fontSize: 14 }} />
              </button>
            </span>
          ))}
          {chips.length > 0 && (
            <button onClick={fapi.reset} className="text-xs text-[var(--muted)] hover:text-[var(--fg)] underline underline-offset-2 ml-1">
              Clear all
            </button>
          )}
        </div>

        {/* Inline search */}
        <div className="relative shrink-0 ml-auto">
          <SearchIcon sx={{ fontSize: 15 }} className="text-[var(--muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className={`${inputClass()} pl-8 w-64`}
            placeholder="ID · title · person · feature area"
            value={f.search}
            onChange={(e) => fapi.set("search", e.target.value)}
          />
        </div>

        {/* Result readout */}
        <div className="shrink-0 text-sm text-[var(--muted)] whitespace-nowrap">
          Showing <span className="font-semibold text-[var(--fg)]">{props.showing.toLocaleString()}</span> of {props.total.toLocaleString()}
        </div>
      </div>
    </div>
  );
}

function FilterPopover(props: {
  fapi: FilterApi;
  settings: Settings;
  memberOptions: { value: string; label: string }[];
  productOptions: { value: string; label: string }[];
  extraTypeOptions: string[];
}) {
  const { fapi } = props;
  const f = fapi.filters;

  return (
    <div className="absolute left-0 top-full mt-2 z-30 w-[min(30rem,90vw)] card shadow-xl p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--fg)]">Filters</h3>
        <button onClick={fapi.reset} className="text-xs text-[var(--muted)] hover:text-[var(--fg)] underline underline-offset-2">
          Reset all
        </button>
      </div>

      {props.productOptions.length > 0 && (
        <Field label="Products">
          <MultiSelect
            options={props.productOptions}
            selected={f.products}
            onChange={(v) => fapi.set("products", v)}
            placeholder="All products"
          />
          {f.products.length > 0 && f.products.length < props.productOptions.length && (
            <span className="text-[11px] text-[var(--muted)] mt-1">
              All metrics reflect the selected product(s) only.
            </span>
          )}
        </Field>
      )}

      <Field label="Members">
        <div className="flex flex-wrap items-center gap-2">
          <MultiSelect options={props.memberOptions} selected={f.members} onChange={(v) => fapi.set("members", v)} placeholder="Everyone" />
          <Segmented
            size="sm"
            value={f.role}
            disabled={f.members.length === 0}
            onChange={(v) => fapi.set("role", v)}
            options={[
              { value: "created", label: "Created by" },
              { value: "assigned", label: "Assigned to" },
              { value: "closed", label: "Closed by" },
              { value: "both", label: "All" },
            ]}
          />
        </div>
        {f.members.length === 0 && (
          <span className="text-[11px] text-[var(--muted)] mt-1">Select members to choose how they relate to a ticket.</span>
        )}
      </Field>

      <Field label="Timeframe">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={f.timeframe}
            onChange={(v) => fapi.setTimeframe(v)}
            minWidth="10rem"
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Segmented
            size="sm"
            value={f.dateDim}
            disabled={f.timeframe === "all"}
            onChange={(v) => fapi.set("dateDim", v)}
            options={[
              { value: "created", label: "Created" },
              { value: "closed", label: "Closed" },
              { value: "both", label: "All" },
            ]}
          />
        </div>
        {f.timeframe === "all" && (
          <span className="text-[11px] text-[var(--muted)] mt-1">Pick a timeframe to bound by created and/or closed date.</span>
        )}
        {(f.timeframe === "custom" || ((f.from || f.to) && f.timeframe !== "all")) && (
          <div className="flex items-center gap-1 mt-2">
            <input type="date" className={inputClass()} value={f.from ?? ""} onChange={(e) => fapi.setCustomRange(e.target.value || null, f.to)} />
            <ArrowRightAltIcon fontSize="small" className="text-[var(--muted)]" />
            <input type="date" className={inputClass()} value={f.to ?? ""} onChange={(e) => fapi.setCustomRange(f.from, e.target.value || null)} />
          </div>
        )}
      </Field>

      <Field label="Type">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            value={f.typeToggle}
            onChange={(v) => fapi.set("typeToggle", v)}
            options={[
              { value: "both", label: "Both" },
              { value: "defect", label: "Defect" },
              { value: "support", label: "Support" },
            ]}
          />
          {props.extraTypeOptions.length > 0 && (
            <div className="flex items-center gap-3">
              {props.extraTypeOptions.map((t) => (
                <label key={t} className="flex items-center gap-1 text-sm text-[var(--fg)]">
                  <input
                    type="checkbox"
                    checked={f.extraTypes.includes(t)}
                    onChange={(e) => fapi.set("extraTypes", e.target.checked ? [...f.extraTypes, t] : f.extraTypes.filter((x) => x !== t))}
                  />
                  {t}
                </label>
              ))}
            </div>
          )}
        </div>
      </Field>

      <Field label="State">
        <Segmented
          value={f.stateToggle}
          onChange={(v) => fapi.set("stateToggle", v)}
          options={[
            { value: "both", label: "Both" },
            { value: "open", label: "Open" },
            { value: "closed", label: "Closed" },
          ]}
        />
      </Field>

    </div>
  );
}
