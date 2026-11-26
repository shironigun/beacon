// A themed single-select dropdown — the native <select> ignores our CSS variables (its option
// list renders in system colors, jarring in dark mode). This matches the Members dropdown.

import { useEffect, useRef, useState } from "react";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";

export interface SelectOption {
  value: string;
  label: string;
}

export function Select(props: {
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
  minWidth?: string;
  align?: "left" | "right";
  up?: boolean; // open upward (for controls near the bottom of the viewport)
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    // Capture-phase + stopPropagation so Esc closes only this dropdown, not an enclosing
    // popover/drawer that also listens for Esc.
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

  const current = props.options.find((o) => o.value === props.value);

  return (
    <div className="relative" ref={ref} style={{ minWidth: props.minWidth }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] text-sm text-left flex items-center justify-between gap-2 hover:border-[var(--primary)] transition-colors"
      >
        <span className="truncate">{current?.label ?? props.value}</span>
        <ArrowDropDownIcon
          fontSize="small"
          className={`text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          className={`absolute z-40 min-w-full max-h-72 overflow-auto card p-1 shadow-lg ${
            props.align === "right" ? "right-0" : "left-0"
          } ${props.up ? "bottom-full mb-1" : "top-full mt-1"}`}
        >
          {props.options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                props.onChange(o.value);
                setOpen(false);
              }}
              className={`w-full text-left px-2 py-1.5 text-sm rounded whitespace-nowrap ${
                o.value === props.value ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "text-[var(--fg)] hover:bg-[var(--surface-2)]"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
