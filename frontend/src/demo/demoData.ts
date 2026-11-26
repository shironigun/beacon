// Fictional sample data for the demo: a made-up SaaS company ("Halcyon") and its support board.
// Generated in the browser from a fixed seed, so every visitor sees the same believable dataset,
// dated relative to today. No real people, companies, or tickets.

import type { AiResult, RefreshJob, Settings, Snapshot, Ticket } from "../types";
import type { BootData } from "../state/bootData";

const DAY = 86_400_000;
const TICKETS = 1800;
const HISTORY_DAYS = 420;

// mulberry32: tiny seeded PRNG, so the dataset is identical on every load.
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PEOPLE = [
  "Avery Chen", "Jordan Patel", "Sam Rivera", "Morgan Lee", "Riley Okafor", "Casey Novak", "Taylor Brooks",
];
const emailOf = (name: string) => name.toLowerCase().replace(/\s+/g, ".") + "@" + "example.com";

const FEATURES: { area: string; tag: string; weight: number; titles: string[] }[] = [
  { area: "Login & SSO", tag: "Auth", weight: 14, titles: ["SSO redirect loops after password reset", "MFA code not accepted on first try", "Session expires while editing a report", "SAML login fails for new workspace"] },
  { area: "Billing & Invoices", tag: "Billing", weight: 12, titles: ["Invoice PDF shows wrong tax total", "Card update fails with generic error", "Proration missing after plan change", "Duplicate charge on annual renewal"] },
  { area: "Reporting", tag: "Reports", weight: 13, titles: ["Weekly report email arrives empty", "Chart totals differ from CSV export", "Date filter ignores time zone", "Scheduled report runs twice"] },
  { area: "Data Import", tag: "Import", weight: 10, titles: ["CSV import stops at row 5,000", "Import mapping resets after upload", "Accented names garbled on import", "Bulk import times out for large files"] },
  { area: "Notifications", tag: "Notifications", weight: 8, titles: ["Push notifications delayed by hours", "Digest email sent to removed users", "Unsubscribe link returns 404", "Duplicate alerts for one event"] },
  { area: "Mobile App", tag: "Mobile", weight: 9, titles: ["App crashes when opening attachments", "Dark mode text unreadable on Android", "Offline edits lost after sync", "Login button unresponsive on iOS 18"] },
  { area: "Integrations", tag: "Integrations", weight: 11, titles: ["Webhook retries never stop", "Slack integration posts to wrong channel", "API rate limit hit by sync job", "Calendar sync drops recurring events"] },
  { area: "Search", tag: "Search", weight: 6, titles: ["Search misses recently created items", "Quotes in search query cause an error", "Search results ignore permissions filter", "Typeahead slow for large workspaces"] },
  { area: "User Management", tag: "Admin", weight: 9, titles: ["Invited user stuck in pending state", "Role change not applied until re-login", "Deactivated user still receives emails", "Bulk user export misses custom fields"] },
  { area: "Performance", tag: "Performance", weight: 8, titles: ["Dashboard takes 20s to load", "Memory spike during nightly job", "Slow page loads in EU region", "Timeouts on large project exports"] },
];
const SUFFIXES = ["", "", "", " (iOS)", " (Android)", " after upgrade", " for EU workspaces", " on Safari", " for enterprise plan"];

const PRODUCTS = [
  { name: "Ledger API", tags: ["Ledger"] },
  { name: "Atlas Sync", tags: ["Atlas"] },
  { name: "Pulse Mobile", tags: ["Pulse"] },
];

const TYPES = [
  { type: "Support", weight: 50, medianDays: 4 },
  { type: "Defect", weight: 25, medianDays: 9 },
  { type: "Bug", weight: 15, medianDays: 7 },
  { type: "User Story", weight: 10, medianDays: 18 },
];
const OPEN_STATES = ["New", "Active", "Active", "Committed", "Resolved", "On Hold"];
const SEVERITIES = ["1 - Critical", "2 - High", "3 - Medium", "3 - Medium", "4 - Low"];

function weighted<T extends { weight: number }>(items: T[], r: number): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let x = r * total;
  for (const i of items) if ((x -= i.weight) < 0) return i;
  return items[items.length - 1];
}

function generateTickets(now: number): Ticket[] {
  const rand = prng(20261126);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());

  const raw = Array.from({ length: TICKETS }, () => {
    const ageDays = Math.pow(rand(), 0.85) * HISTORY_DAYS; // slightly more recent volume
    const kind = weighted(TYPES, rand());
    const feature = weighted(FEATURES, rand());
    const ttc = Math.max(0.05, kind.medianDays * Math.exp(normal() * 0.95));
    const stuck = rand() < 0.04; // a few tickets never close
    const closed = !stuck && ttc < ageDays;
    const product = rand() < 0.25 ? pick(PRODUCTS) : null;
    return { ageDays, kind, feature, ttc, closed, product, creator: pick(PEOPLE), owner: pick(PEOPLE),
      title: pick(feature.titles) + pick(SUFFIXES), openState: pick(OPEN_STATES),
      priority: 1 + Math.floor(rand() * 4), severity: pick(SEVERITIES), touch: rand() };
  }).sort((a, b) => b.ageDays - a.ageDays);

  return raw.map((r, i) => {
    const created = now - r.ageDays * DAY;
    const closedAt = r.closed ? created + r.ttc * DAY : null;
    const isDefect = r.kind.type === "Defect" || r.kind.type === "Bug";
    const iso = (ms: number | null) => (ms == null ? null : new Date(ms).toISOString());
    return {
      id: 41000 + i,
      type: r.kind.type,
      state: r.closed ? (r.kind.type === "User Story" ? "Done" : "Closed") : r.openState,
      isOpen: !r.closed,
      reason: null,
      title: r.title,
      areaPath: "Halcyon\\Support",
      iterationPath: null,
      boardColumn: null,
      createdBy: r.creator,
      createdByEmail: emailOf(r.creator),
      createdDate: iso(created),
      assignedTo: r.owner,
      assignedToEmail: emailOf(r.owner),
      closedBy: r.closed ? r.owner : null,
      closedByEmail: r.closed ? emailOf(r.owner) : null,
      closedDate: iso(closedAt),
      resolvedBy: null,
      resolvedByEmail: null,
      resolvedDate: null,
      changedDate: iso(closedAt ?? created + r.touch * (now - created)),
      tags: [r.feature.tag, ...(r.product ? r.product.tags : [])],
      priority: r.priority,
      severity: isDefect ? r.severity : null,
      featureArea: r.feature.area,
      closeDateSource: r.closed ? "closed" : null,
      daysToClose: r.closed ? Math.round(r.ttc * 10) / 10 : null,
      daysOpen: r.closed ? null : Math.round(r.ageDays * 10) / 10,
    };
  });
}

function demoSettings(): Settings {
  return {
    ado: { organization: "halcyon", project: "Halcyon", areaPath: "Halcyon\\Support", includeChildren: true, apiVersion: "7.1", pat: "" },
    roster: PEOPLE.map((name) => ({ name, email: emailOf(name) })),
    workItemTypes: TYPES.map((t) => t.type),
    defectTypes: ["Defect", "Bug"],
    supportTypes: ["Support"],
    stateMap: { New: "open", Active: "open", Committed: "open", Resolved: "open", "On Hold": "open", Closed: "closed", Done: "closed" },
    featureRules: FEATURES.map((f) => ({ area: f.area, tags: [f.tag], keywords: [] })),
    products: PRODUCTS,
    ai: { enabled: true, provider: "api", apiKey: "", cliPath: "claude", model: "claude-opus-4-8", contextWindow: 200_000, effort: "medium" },
  };
}

// A pre-written analysis built from the generated numbers, so the AI tab works with no API calls.
function demoAnalysis(tickets: Ticket[]): AiResult {
  const open = tickets.filter((t) => t.isOpen);
  const byArea = new Map<string, Ticket[]>();
  for (const t of open) byArea.set(t.featureArea, [...(byArea.get(t.featureArea) ?? []), t]);
  const top = [...byArea.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  const oldest = [...open].sort((a, b) => (b.daysOpen ?? 0) - (a.daysOpen ?? 0))[0];
  const ids = (ts: Ticket[]) => ts.slice(0, 8).map((t) => t.id);
  return {
    headline: `${open.length} open tickets; ${top[0][0]} and ${top[1][0]} carry the most open work.`,
    tldr: [
      `${tickets.length - open.length} of ${tickets.length} tickets are closed; support requests close fastest.`,
      `${top[0][0]} has ${top[0][1].length} open tickets, the largest backlog of any area.`,
      `The oldest open ticket (#${oldest.id}) has been open ${Math.round(oldest.daysOpen ?? 0)} days.`,
    ],
    themes: top.map(([area, ts]) => ({
      name: area,
      description: `${ts.length} open tickets, mostly ${ts[0].type.toLowerCase()} work. Recurring reports point to the same few root causes.`,
      ticketIds: ids(ts),
    })),
    risks: [
      `${top[0][0]} backlog keeps growing faster than it closes.`,
      "A small set of tickets has stalled for months without an owner update.",
    ],
    wins: ["Median time to close for support requests stays under a week.", "Defect volume is flat quarter over quarter."],
    generatedBy: "Sample analysis (demo data)",
    note: "This is a pre-written example. In a real workspace, Claude analyzes your current filtered tickets.",
  };
}

// Plays a believable refresh (same phases as the real background job) without any network.
// Returns a cancel function.
export function simulateRefresh(total: number, since: string | null, onUpdate: (job: RefreshJob) => void): () => void {
  const startedAt = new Date().toISOString();
  const steps: RefreshJob[] = [{ state: "running", phase: "querying", done: 0, total: null, startedAt }];
  for (let done = 0; done < total; done = Math.min(total, done + 200)) {
    steps.push({ state: "running", phase: "fetching", done, total, startedAt });
  }
  steps.push({ state: "running", phase: "fetching", done: total, total, startedAt });
  steps.push({ state: "running", phase: "processing", startedAt }, { state: "running", phase: "saving", startedAt });
  steps.push({ state: "done", startedAt, durationS: 3.4, summary: { ticketCount: total, added: 3, closed: 5, removed: 0, since } });
  const timers = steps.map((s, i) => setTimeout(() => onUpdate(s), i * 300));
  return () => timers.forEach(clearTimeout);
}

export function buildDemo(now = Date.now()): BootData {
  const tickets = generateTickets(now);
  const snapshot: Snapshot = {
    generatedAt: new Date(now - 4 * 60_000).toISOString(),
    org: "halcyon",
    project: "Halcyon",
    areaPath: "Halcyon\\Support",
    ticketCount: tickets.length,
    tickets,
    discoveredTypes: TYPES.map((t) => t.type),
    discoveredStates: [...new Set(tickets.map((t) => t.state))].sort(),
  };
  return { snapshot, settings: demoSettings(), filters: null, ai: demoAnalysis(tickets), exportedAt: null, mode: "demo" };
}
