// The single switch between "live" and "export" mode. When the Python service builds a
// downloadable HTML file it injects `window.__BEACON_DATA__` before the app script runs
// (see backend/app/export.py). If that global is present we boot read-only from embedded
// data; otherwise we boot live and talk to the API. One bundle, one code path.

import type { AiResult, Filters, Settings, Snapshot } from "../types";

export interface BootData {
  snapshot: Snapshot | null;
  settings: Settings | null;
  filters: Partial<Filters> | null;
  ai: AiResult | null;
  exportedAt: string | null;
  mode: "export";
}

declare global {
  interface Window {
    __BEACON_DATA__?: BootData;
  }
}

export function bootData(): BootData | null {
  return typeof window !== "undefined" && window.__BEACON_DATA__ ? window.__BEACON_DATA__ : null;
}

export const isExport = (): boolean => bootData() !== null;
