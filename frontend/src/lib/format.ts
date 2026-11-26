export function fmtDays(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n < 1) return `${Math.round(n * 24)}h`;
  if (n < 30) return `${n.toFixed(1)}d`;
  return `${(n / 30).toFixed(1)}mo`;
}

export function fmtInt(n: number): string {
  return n.toLocaleString("en-US");
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function pct(part: number, whole: number): string {
  if (!whole) return "0%";
  return `${Math.round((100 * part) / whole)}%`;
}
