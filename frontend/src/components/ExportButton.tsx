// Downloads the current dashboard as a self-contained HTML file. The server injects the live
// snapshot + current filters into the same bundle, so the downloaded file opens offline with
// every filter still recomputing. Hidden in export mode (a static file can't re-export).

import { useState } from "react";
import type { AiResult, Filters } from "../types";
import { api } from "../lib/api";
import { Button } from "./ui";
import DownloadIcon from "@mui/icons-material/Download";

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, "");
}

export function ExportButton(props: { filters: Filters; ai: AiResult | null }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      const html = await api.export({
        filters: props.filters,
        ai: props.ai,
        exportedAt: new Date().toISOString(),
      });
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `beacon-report-${todayStamp()}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-end">
      <Button variant="primary" onClick={run} disabled={busy}>
        <DownloadIcon fontSize="small" /> {busy ? "Preparing…" : "Download HTML"}
      </Button>
      {err && <span className="text-xs text-[var(--open)] mt-1">{err}</span>}
    </div>
  );
}
