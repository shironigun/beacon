// "Show WIQL" affordance — emits the exact query behind a card's numbers so the dashboard
// documents itself. This is what turns Beacon into the answer to "show my queries".

import { useState } from "react";
import type { Filters, Settings } from "../types";
import { buildWiql } from "../lib/wiql";
import { adoBoardQueryUrl } from "../lib/wiql";
import CodeIcon from "@mui/icons-material/Code";
import CloseIcon from "@mui/icons-material/Close";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

export function WiqlPopover(props: { filters: Filters; settings: Settings; productTags?: string[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wiql = buildWiql(props.filters, props.settings, { productTags: props.productTags });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(wiql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked (e.g. file:// export) — the text is still visible to copy manually */
    }
  };

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="text-xs text-[var(--muted)] hover:text-[var(--primary)] inline-flex items-center gap-1"
      >
        <CodeIcon sx={{ fontSize: 15 }} /> Show WIQL
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-[min(90vw,32rem)] card p-3 shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--fg)]">{props.label ?? "Query behind this view"}</span>
            <button onClick={() => setOpen(false)} className="text-[var(--muted)] hover:text-[var(--fg)] flex items-center" title="Close">
              <CloseIcon sx={{ fontSize: 16 }} />
            </button>
          </div>
          <pre className="text-xs bg-[var(--surface-2)] rounded p-2 overflow-x-auto whitespace-pre-wrap text-[var(--fg)]">
            {wiql}
          </pre>
          <div className="flex items-center gap-3 mt-2">
            <button onClick={copy} className="text-xs text-[var(--primary)] hover:underline">
              {copied ? "Copied ✓" : "Copy"}
            </button>
            <a
              href={adoBoardQueryUrl(props.settings)}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-[var(--primary)] hover:underline inline-flex items-center gap-1"
            >
              Open ADO Queries <OpenInNewIcon sx={{ fontSize: 13 }} />
            </a>
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-2">
            Note: closed-in-range filters on <code>StateChangeDate</code> (ClosedDate can't appear in a WHERE clause —
            TF51535), and WIQL dates are date-precision only.
          </p>
        </div>
      )}
    </div>
  );
}
