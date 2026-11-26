// Compact checkbox dropdown for the member multi-select. Closes on outside click.

import { useEffect, useRef, useState } from "react";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";

export interface Option {
  value: string;
  label: string;
}

export function MultiSelect(props: {
  options: Option[];
  selected: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    // Capture-phase Esc so it closes only this menu, not an enclosing popover.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const toggle = (v: string) =>
    props.onChange(props.selected.includes(v) ? props.selected.filter((x) => x !== v) : [...props.selected, v]);

  const summary =
    props.selected.length === 0
      ? props.placeholder ?? "All"
      : props.selected.length === 1
        ? props.options.find((o) => o.value === props.selected[0])?.label ?? "1 selected"
        : `${props.selected.length} selected`;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="min-w-[10rem] px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-sm text-left flex items-center justify-between gap-2"
      >
        <span className={props.selected.length ? "text-[var(--fg)]" : "text-[var(--muted)]"}>{summary}</span>
        <ArrowDropDownIcon fontSize="small" className="text-[var(--muted)]" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-64 max-h-72 overflow-auto card p-1 shadow-lg">
          {props.selected.length > 0 && (
            <button
              onClick={() => props.onChange([])}
              className="w-full text-left px-2 py-1.5 text-xs text-[var(--muted)] hover:bg-[var(--surface-2)] rounded"
            >
              Clear selection
            </button>
          )}
          {props.options.map((o) => (
            <label
              key={o.value}
              className="flex items-center gap-2 px-2 py-1.5 text-sm rounded hover:bg-[var(--surface-2)] cursor-pointer"
            >
              <input type="checkbox" checked={props.selected.includes(o.value)} onChange={() => toggle(o.value)} />
              <span className="text-[var(--fg)]">{o.label}</span>
            </label>
          ))}
          {props.options.length === 0 && <div className="px-2 py-2 text-xs text-[var(--muted)]">No members configured</div>}
        </div>
      )}
    </div>
  );
}
