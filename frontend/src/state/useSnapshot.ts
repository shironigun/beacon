// Loads snapshot + settings once. In export mode both come from the embedded blob (no
// network). In live mode they come from the API; a missing snapshot (404) is not an error —
// it just means "click Refresh from ADO", so the UI can show a first-run empty state.

import { useCallback, useEffect, useState } from "react";
import type { Settings, Snapshot } from "../types";
import { api } from "../lib/api";
import { bootData, isExport } from "./bootData";

export interface AppData {
  snapshot: Snapshot | null;
  settings: Settings | null;
  loading: boolean;
  error: string | null;
  needsRefresh: boolean; // live mode, no snapshot yet
  reloadSnapshot: () => Promise<void>;
  reloadSettings: () => Promise<void>;
  setSettings: (s: Settings) => void;
}

export function useSnapshot(authed: boolean): AppData {
  const boot = bootData();
  const exportMode = isExport();

  const [snapshot, setSnapshot] = useState<Snapshot | null>(boot?.snapshot ?? null);
  const [settings, setSettingsState] = useState<Settings | null>(boot?.settings ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);

  const reloadSnapshot = useCallback(async () => {
    if (exportMode) return;
    try {
      const s = await api.getSnapshot();
      setSnapshot(s);
      setNeedsRefresh(false);
    } catch (e) {
      // 404 → first run; surface as "needs refresh", anything else as a real error.
      const msg = e instanceof Error ? e.message : String(e);
      if (/no snapshot/i.test(msg)) setNeedsRefresh(true);
      else setError(msg);
    }
  }, [exportMode]);

  const reloadSettings = useCallback(async () => {
    if (exportMode) return;
    const s = await api.getSettings();
    setSettingsState(s);
  }, [exportMode]);

  useEffect(() => {
    if (exportMode || !authed) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        await reloadSettings();
        await reloadSnapshot();
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [exportMode, authed, reloadSettings, reloadSnapshot]);

  return {
    snapshot,
    settings,
    loading,
    error,
    needsRefresh,
    reloadSnapshot,
    reloadSettings,
    setSettings: setSettingsState,
  };
}
