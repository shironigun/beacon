// Small shared primitives, all driven by the CSS custom properties in index.css so light/dark
// swap for free. Kept deliberately plain — Beacon's value is in the numbers, not chrome.

import React from "react";

export function Card(props: { title?: string; right?: React.ReactNode; className?: string; tour?: string; children: React.ReactNode }) {
  return (
    <section className={`card p-4 ${props.className ?? ""}`} data-tour={props.tour}>
      {(props.title || props.right) && (
        <header className="flex items-center justify-between mb-3">
          {props.title && <h2 className="text-sm font-semibold text-[var(--fg)]">{props.title}</h2>}
          {props.right}
        </header>
      )}
      {props.children}
    </section>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" };
export function Button({ variant = "outline", className = "", ...rest }: BtnProps) {
  const base = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  const styles: Record<string, string> = {
    primary: "bg-[var(--primary)] text-[var(--primary-fg)] hover:opacity-90",
    ghost: "text-[var(--fg)] hover:bg-[var(--surface-2)]",
    outline: "border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-2)]",
  };
  return <button className={`${base} ${styles[variant]} ${className}`} {...rest} />;
}

// A segmented control — the Type / State / role toggles all use this.
export function Segmented<T extends string>(props: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  const pad = props.size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm";
  return (
    <div className={`inline-flex rounded-md border border-[var(--border)] overflow-hidden ${props.disabled ? "opacity-50" : ""}`}>
      {props.options.map((o) => (
        <button
          key={o.value}
          disabled={props.disabled}
          onClick={() => props.onChange(o.value)}
          className={`${pad} font-medium transition-colors ${props.disabled ? "cursor-not-allowed" : ""} ${
            props.value === o.value
              ? "bg-[var(--primary)] text-[var(--primary-fg)]"
              : "bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-2)]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-[var(--muted)]">{props.label}</span>
      {props.children}
    </label>
  );
}

export function inputClass(): string {
  return "px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] text-sm outline-none focus:border-[var(--primary)]";
}
