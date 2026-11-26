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
  // "export": a downloaded report. "demo": the sample-data demo (see demo/demoData.ts).
  mode: "export" | "demo";
}

declare global {
  interface Window {
    __BEACON_DATA__?: BootData;
  }
}

export function bootData(): BootData | null {
  return typeof window !== "undefined" && window.__BEACON_DATA__ ? window.__BEACON_DATA__ : null;
}

// True for both a downloaded export and the demo: either way the app runs read-only from
// embedded data and never calls the API.
export const isExport = (): boolean => bootData() !== null;
export const isDemo = (): boolean => bootData()?.mode === "demo";

// Build-time demo setting (VITE_DEMO). Unknown values mean "off".
export const DEMO_SETTING: "off" | "on" | "only" =
  import.meta.env.VITE_DEMO === "on" || import.meta.env.VITE_DEMO === "only" ? import.meta.env.VITE_DEMO : "off";

// The demo runs at ?demo. Leaving it reloads the page without the flag.
export const demoRequested = (): boolean =>
  DEMO_SETTING !== "off" && new URLSearchParams(window.location.search).has("demo");
export const enterDemo = () => window.location.assign(`${window.location.pathname}?demo`);
export const exitDemo = () => window.location.assign(window.location.pathname);
