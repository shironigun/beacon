// Pure aggregation over Ticket[] — the core of Beacon. Every number on screen comes from here,
// computed over the currently filtered set. This is the fix for the old report's central bug,
// where aggregates were baked at generation time and never recomputed.

import type { Filters, Product, Settings, Ticket } from "../types";

// ---- filtering -------------------------------------------------------------

function inTimeframe(t: Ticket, f: Filters): boolean {
  if (f.timeframe === "all") return true;
  // within(): true/false if the date is known, null if the ticket has no such date.
  const within = (raw: string | null | undefined): boolean | null => {
    if (!raw) return null;
    const d = new Date(raw).getTime();
    if (f.from && d < new Date(f.from).getTime()) return false;
    if (f.to && d > new Date(f.to + "T23:59:59").getTime()) return false;
    return true;
  };
  const closeRaw = t.closedDate ?? t.resolvedDate ?? t.changedDate;
  if (f.dateDim === "both") {
    // Match if EITHER the created date or the close date falls in the range.
    return within(t.createdDate) === true || within(closeRaw) === true;
  }
  const raw = f.dateDim === "closed" ? closeRaw : t.createdDate;
  const w = within(raw);
  if (w === null) return f.dateDim === "closed" ? false : true;
  return w;
}

function matchesType(t: Ticket, f: Filters, settings: Settings): boolean {
  const isDefect = settings.defectTypes.includes(t.type);
  const isSupport = settings.supportTypes.includes(t.type);
  const extras = f.extraTypes.includes(t.type);
  if (f.typeToggle === "defect") return isDefect || extras;
  if (f.typeToggle === "support") return isSupport || extras;
  // both
  if (f.extraTypes.length) return isDefect || isSupport || extras;
  return isDefect || isSupport;
}

function matchesMember(t: Ticket, f: Filters): boolean {
  if (f.members.length === 0) return true;
  if (f.role === "both") {
    // Match if the person is the creator, the current assignee, OR the closer.
    return [t.createdByEmail, t.assignedToEmail, t.closedByEmail].some((e) => e != null && f.members.includes(e));
  }
  const email =
    f.role === "created" ? t.createdByEmail :
    f.role === "assigned" ? t.assignedToEmail :
    t.closedByEmail;
  return email != null && f.members.includes(email);
}

function matchesState(t: Ticket, f: Filters): boolean {
  if (f.stateToggle === "open") return t.isOpen;
  if (f.stateToggle === "closed") return !t.isOpen;
  return true;
}

function matchesSearch(t: Ticket, f: Filters): boolean {
  if (!f.search.trim()) return true;
  const q = f.search.toLowerCase();
  return (
    String(t.id).includes(q) ||
    t.title.toLowerCase().includes(q) ||
    (t.assignedTo ?? "").toLowerCase().includes(q) ||
    (t.createdBy ?? "").toLowerCase().includes(q) ||
    t.featureArea.toLowerCase().includes(q)
  );
}

// A stable fingerprint of a ticket set — used to tell whether a cached AI analysis still
// matches the data currently on screen (so we never silently re-spend tokens, and can flag
// a result as stale when filters change).
export function ticketSignature(tickets: Ticket[]): string {
  return tickets
    .map((t) => t.id)
    .sort((a, b) => a - b)
    .join(",");
}

export function applyFilters(tickets: Ticket[], f: Filters, settings: Settings): Ticket[] {
  return tickets.filter(
    (t) =>
      matchesType(t, f, settings) &&
      matchesMember(t, f) &&
      matchesState(t, f) &&
      inTimeframe(t, f) &&
      matchesSearch(t, f)
  );
}

// ---- summary stats ---------------------------------------------------------

function mean(nums: number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface Summary {
  total: number;
  open: number;
  closed: number;
  avgDaysToClose: number | null;
  medianDaysToClose: number | null;
  avgAgeOpen: number | null;
  oldestOpen: Ticket | null;
  closeDateApprox: number; // count of closed tickets whose close date was a fallback
}

export function summarize(tickets: Ticket[]): Summary {
  const open = tickets.filter((t) => t.isOpen);
  const closed = tickets.filter((t) => !t.isOpen);
  const dtc = closed.map((t) => t.daysToClose).filter((n): n is number => n != null);
  const ages = open.map((t) => t.daysOpen).filter((n): n is number => n != null);
  const oldestOpen = open.reduce<Ticket | null>(
    (acc, t) => (t.daysOpen != null && (!acc || (acc.daysOpen ?? 0) < t.daysOpen) ? t : acc),
    null
  );
  return {
    total: tickets.length,
    open: open.length,
    closed: closed.length,
    avgDaysToClose: mean(dtc),
    medianDaysToClose: median(dtc),
    avgAgeOpen: mean(ages),
    oldestOpen,
    closeDateApprox: closed.filter((t) => t.closeDateSource && t.closeDateSource !== "closed").length,
  };
}

// ---- grouped breakdowns ----------------------------------------------------

export interface MemberRow {
  name: string;
  email: string | null;
  created: number;
  closed: number;
  open: number;
  avgDaysToClose: number | null;
}

// Counts each ticket under its creator, its closer, and (if open) its current assignee.
export function byMember(tickets: Ticket[]): MemberRow[] {
  const rows = new Map<string, MemberRow>();
  const get = (name: string, email: string | null) => {
    const key = email ?? name;
    let r = rows.get(key);
    if (!r) {
      r = { name, email, created: 0, closed: 0, open: 0, avgDaysToClose: null };
      rows.set(key, r);
    }
    return r;
  };
  const dtcAccum = new Map<string, number[]>();

  for (const t of tickets) {
    if (t.createdBy) get(t.createdBy, t.createdByEmail).created++;
    if (!t.isOpen && t.closedBy) {
      const r = get(t.closedBy, t.closedByEmail);
      r.closed++;
      if (t.daysToClose != null) {
        const key = r.email ?? r.name;
        (dtcAccum.get(key) ?? dtcAccum.set(key, []).get(key)!).push(t.daysToClose);
      }
    }
    if (t.isOpen && t.assignedTo) get(t.assignedTo, t.assignedToEmail).open++;
  }
  for (const [key, arr] of dtcAccum) {
    const r = rows.get(key);
    if (r) r.avgDaysToClose = mean(arr);
  }
  return [...rows.values()].sort((a, b) => b.created + b.closed - (a.created + a.closed));
}

export interface FeatureRow { area: string; open: number; closed: number; total: number; }

export function byFeature(tickets: Ticket[]): FeatureRow[] {
  const rows = new Map<string, FeatureRow>();
  for (const t of tickets) {
    let r = rows.get(t.featureArea);
    if (!r) {
      r = { area: t.featureArea, open: 0, closed: 0, total: 0 };
      rows.set(t.featureArea, r);
    }
    r.total++;
    if (t.isOpen) r.open++;
    else r.closed++;
  }
  return [...rows.values()].sort((a, b) => b.total - a.total);
}

// ---- products (cross-team dependencies) ------------------------------------

// A ticket belongs to a product when any of its tags contains one of the product's tokens as a
// WHOLE WORD (case-insensitive) — so "Atlas" catches "ATLAS", "Atlas Sync", "Blocked on Atlas
// side", but a short token like "DIS" won't match "display" or "discount".
function compileTokens(tags: string[]): RegExp[] {
  return tags
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"));
}

function matchesProduct(t: Ticket, res: RegExp[]): boolean {
  if (!res.length) return false;
  return t.tags.some((tag) => res.some((re) => re.test(tag)));
}

export function productTickets(tickets: Ticket[], product: Product): Ticket[] {
  const res = compileTokens(product.tags);
  return tickets.filter((t) => matchesProduct(t, res));
}

// Narrow tickets to those matching any of the selected products.
// Empty selectedNames (or all selected) = no narrowing → returns tickets unchanged.
export function filterByProducts(tickets: Ticket[], selectedNames: string[], allProducts: Product[]): Ticket[] {
  if (!selectedNames.length || selectedNames.length >= allProducts.length) return tickets;
  const regexSets = allProducts
    .filter((p) => selectedNames.includes(p.name))
    .map((p) => compileTokens(p.tags));
  return tickets.filter((t) => regexSets.some((res) => matchesProduct(t, res)));
}

export interface ProductRow { name: string; open: number; closed: number; total: number; }

export function byProduct(tickets: Ticket[], products: Product[]): ProductRow[] {
  return products
    .map((p) => {
      const res = compileTokens(p.tags);
      let open = 0;
      let closed = 0;
      for (const t of tickets) {
        if (!matchesProduct(t, res)) continue;
        if (t.isOpen) open++;
        else closed++;
      }
      return { name: p.name, open, closed, total: open + closed };
    })
    .sort((a, b) => b.total - a.total);
}

// ---- trend -----------------------------------------------------------------

export interface TrendPoint { bucket: string; created: number; closed: number; net: number; }

function bucketKey(iso: string, grain: "week" | "month"): string {
  const d = new Date(iso);
  if (grain === "month") {
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  }
  // ISO week start (Monday) as YYYY-MM-DD
  const day = (d.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return monday.toISOString().slice(0, 10);
}

export function trend(tickets: Ticket[], grain: "week" | "month"): TrendPoint[] {
  const map = new Map<string, TrendPoint>();
  const get = (k: string) => {
    let p = map.get(k);
    if (!p) {
      p = { bucket: k, created: 0, closed: 0, net: 0 };
      map.set(k, p);
    }
    return p;
  };
  for (const t of tickets) {
    if (t.createdDate) get(bucketKey(t.createdDate, grain)).created++;
    const cd = t.closedDate ?? (t.isOpen ? null : t.resolvedDate ?? t.changedDate);
    if (!t.isOpen && cd) get(bucketKey(cd, grain)).closed++;
  }
  const points = [...map.values()].sort((a, b) => a.bucket.localeCompare(b.bucket));
  for (const p of points) p.net = p.created - p.closed;
  return points;
}

// Choose a sensible grain from the span of the data.
export function pickGrain(tickets: Ticket[]): "week" | "month" {
  const dates = tickets.map((t) => t.createdDate).filter(Boolean) as string[];
  if (dates.length < 2) return "week";
  const times = dates.map((d) => new Date(d).getTime());
  const spanDays = (Math.max(...times) - Math.min(...times)) / 86400000;
  return spanDays > 120 ? "month" : "week";
}
