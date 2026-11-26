// Mirrors backend/app/models.py.

export interface Ticket {
  id: number;
  type: string;
  state: string;
  isOpen: boolean;
  reason: string | null;
  title: string;
  areaPath: string | null;
  iterationPath: string | null;
  boardColumn: string | null;
  createdBy: string | null;
  createdByEmail: string | null;
  createdDate: string | null;
  assignedTo: string | null;
  assignedToEmail: string | null;
  closedBy: string | null;
  closedByEmail: string | null;
  closedDate: string | null;
  resolvedBy: string | null;
  resolvedByEmail: string | null;
  resolvedDate: string | null;
  changedDate: string | null;
  tags: string[];
  priority: number | null;
  severity: string | null;
  featureArea: string;
  closeDateSource: "closed" | "resolved" | "changed" | null;
  daysToClose: number | null;
  daysOpen: number | null;
}

export interface Snapshot {
  generatedAt: string;
  org: string;
  project: string;
  areaPath: string;
  ticketCount: number;
  tickets: Ticket[];
  discoveredTypes: string[];
  discoveredStates: string[];
}

export interface RosterMember { name: string; email: string; }
export interface FeatureRule { area: string; tags: string[]; keywords: string[]; }
export interface Product { name: string; tags: string[]; }

export interface AdoConnection {
  organization: string;
  project: string;
  areaPath: string;
  includeChildren: boolean;
  apiVersion: string;
  pat: string;
  patExpiresOn?: string; // YYYY-MM-DD, entered by an admin
  hasPat?: boolean;
  patFromEnv?: boolean;
}

// Shared ADO health from /api/status: the last refresh/health-check outcome, same for every user.
export interface AdoStatus {
  lastSuccessAt: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
}

export interface RefreshSummary {
  ticketCount: number;
  added: number;
  closed: number;
  removed: number;
  since: string | null; // previous snapshot's generatedAt; null on the first pull
}

// Background refresh job from /api/refresh/status, shared by every user.
export interface RefreshJob {
  state: "idle" | "running" | "done" | "error";
  phase?: "querying" | "fetching" | "processing" | "saving";
  done?: number;
  total?: number | null;
  startedAt?: string;
  startedBy?: string;
  finishedAt?: string | null;
  durationS?: number | null;
  error?: string | null;
  summary?: RefreshSummary | null;
}

export type AiProvider = "api" | "cli";
// Matches the Claude CLI's `--effort` levels (the /effort command).
export type AiEffort = "low" | "medium" | "high" | "xhigh" | "max";

export interface AiConfig {
  enabled: boolean;
  provider: AiProvider;
  apiKey: string;
  cliPath: string;
  model: string;
  contextWindow: number;
  effort: AiEffort;
  hasKey?: boolean;
}

export interface Settings {
  ado: AdoConnection;
  roster: RosterMember[];
  workItemTypes: string[];
  defectTypes: string[];
  supportTypes: string[];
  stateMap: Record<string, "open" | "closed">;
  featureRules: FeatureRule[];
  products: Product[];
  ai: AiConfig;
}

// Filter state.
export type RoleDim = "created" | "assigned" | "closed" | "both";
export type DateDim = "created" | "closed" | "both";
export type TypeToggle = "both" | "defect" | "support";
export type StateToggle = "both" | "open" | "closed";

export interface Filters {
  members: string[]; // emails
  role: RoleDim;
  timeframe: string; // preset key or "custom" | "all"
  from: string | null;
  to: string | null;
  dateDim: DateDim;
  typeToggle: TypeToggle;
  extraTypes: string[]; // e.g. Bug, User Story when shown
  stateToggle: StateToggle;
  search: string;
  products: string[]; // selected product names; [] = all
}

export interface AiResult {
  headline: string;
  tldr: string[];
  themes: { name: string; description: string; ticketIds: number[] }[];
  risks: string[];
  wins: string[];
  generatedBy?: string;
  note?: string;
}

export interface Whoami { user: string | null; isAdmin: boolean; adminConfigured: boolean; }
export interface UsageEntry {
  ts: string;
  user: string | null;
  provider: string;
  model: string;
  tickets: number;
  inputTokens: number | null;
  outputTokens: number | null;
  estCostUsd: number | null;
}
export interface UsageReport {
  entries: UsageEntry[];
  totals: { runs: number; inputTokens: number; outputTokens: number; estCostUsd: number };
}
