// Build the WIQL behind a dashboard card, so every number documents itself. Honors the two
// ADO gotchas: ClosedDate can't appear in WHERE (TF51535) — use State + StateChangeDate; and
// WIQL dates are date-precision only (no time component).

import { isDemo } from "../state/bootData";
import type { Filters, Settings } from "../types";

function q(s: string): string {
  return s.replace(/'/g, "''");
}

function areaClause(settings: Settings): string {
  const op = settings.ado.includeChildren ? "UNDER" : "=";
  return `[System.AreaPath] ${op} '${q(settings.ado.areaPath)}'`;
}

function typeClause(f: Filters, settings: Settings): string | null {
  let types: string[] = [];
  if (f.typeToggle === "defect") types = settings.defectTypes;
  else if (f.typeToggle === "support") types = settings.supportTypes;
  else types = [...settings.supportTypes, ...settings.defectTypes];
  types = [...new Set([...types, ...f.extraTypes])];
  if (!types.length) return null;
  return `[System.WorkItemType] IN (${types.map((t) => `'${q(t)}'`).join(", ")})`;
}

function dateOnly(iso: string | null): string | null {
  return iso ? iso.slice(0, 10) : null;
}

export function buildWiql(
  f: Filters,
  settings: Settings,
  opts: { stateToggle?: "open" | "closed" | "both"; forClosedCount?: boolean; productTags?: string[] } = {}
): string {
  const where: string[] = [`[System.TeamProject] = '${q(settings.ado.project)}'`, areaClause(settings)];
  const tc = typeClause(f, settings);
  if (tc) where.push(tc);

  const stateToggle = opts.stateToggle ?? f.stateToggle;
  const openStates = Object.entries(settings.stateMap).filter(([, v]) => v === "open").map(([k]) => k);
  const closedStates = Object.entries(settings.stateMap).filter(([, v]) => v === "closed").map(([k]) => k);

  if (stateToggle === "open" && openStates.length) {
    where.push(`[System.State] IN (${openStates.map((s) => `'${q(s)}'`).join(", ")})`);
  } else if (stateToggle === "closed" && closedStates.length) {
    where.push(`[System.State] IN (${closedStates.map((s) => `'${q(s)}'`).join(", ")})`);
  }

  // Member scope. "both" matches the person as creator OR assignee OR closer.
  if (f.members.length) {
    const list = f.members.map((m) => `'${q(m)}'`).join(", ");
    if (f.role === "both") {
      where.push(
        `([System.CreatedBy] IN (${list}) OR [System.AssignedTo] IN (${list}) OR [Microsoft.VSTS.Common.ClosedBy] IN (${list}))`
      );
    } else {
      const field =
        f.role === "created" ? "[System.CreatedBy]" :
        f.role === "assigned" ? "[System.AssignedTo]" :
        "[Microsoft.VSTS.Common.ClosedBy]";
      where.push(`${field} IN (${list})`);
    }
  }

  // Product tag filter: match any of the product's tags in [System.Tags].
  if (opts.productTags?.length) {
    const tagClauses = opts.productTags.map((t) => `[System.Tags] CONTAINS '${q(t)}'`);
    where.push(`(${tagClauses.join(" OR ")})`);
  }

  // Timeframe. For a closed-in-range query, ClosedDate can't be used in WHERE — fall back to
  // StateChangeDate paired with the closed-state set.
  const from = dateOnly(f.from);
  const to = dateOnly(f.to);
  if (f.timeframe !== "all" && (from || to)) {
    const range = (fld: string): string => {
      const cs: string[] = [];
      if (from) cs.push(`${fld} >= '${from}'`);
      if (to) cs.push(`${fld} <= '${to}'`);
      return cs.join(" AND ");
    };
    if (f.dateDim === "both") {
      where.push(`(${range("[System.CreatedDate]")} OR ${range("[Microsoft.VSTS.Common.StateChangeDate]")})`);
    } else if (f.dateDim === "closed") {
      if (from) where.push(`[Microsoft.VSTS.Common.StateChangeDate] >= '${from}'`);
      if (to) where.push(`[Microsoft.VSTS.Common.StateChangeDate] <= '${to}'`);
    } else {
      if (from) where.push(`[System.CreatedDate] >= '${from}'`);
      if (to) where.push(`[System.CreatedDate] <= '${to}'`);
    }
  }

  return (
    "SELECT [System.Id], [System.Title], [System.WorkItemType], [System.State],\n" +
    "       [System.CreatedBy], [System.AssignedTo], [Microsoft.VSTS.Common.ClosedBy]\n" +
    "FROM WorkItems\n" +
    "WHERE " +
    where.join("\n  AND ") +
    "\nORDER BY [System.CreatedDate] DESC"
  );
}

// No links in the demo: its organization is fictional.
export function adoWorkItemUrl(settings: Settings, id: number): string | undefined {
  if (isDemo()) return undefined;
  const org = settings.ado.organization;
  const project = encodeURIComponent(settings.ado.project);
  return `https://dev.azure.com/${org}/${project}/_workitems/edit/${id}`;
}

export function adoBoardQueryUrl(settings: Settings): string | undefined {
  if (isDemo()) return undefined;
  const org = settings.ado.organization;
  const project = encodeURIComponent(settings.ado.project);
  return `https://dev.azure.com/${org}/${project}/_queries`;
}
