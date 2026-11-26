// AI impact analysis — its own view. It never runs on mount or on tab switch; the model is
// called only when the user clicks Run / Regenerate. Each result is stamped (in App) with the
// ticket set it was produced from, so when filters change the previous result is shown dimmed
// under a "stale" banner rather than silently re-spending tokens.
//
// Result is laid out for scannability: an executive-summary hero, a TL;DR callout, clickable
// theme cards (open a ticket drill-down), and colour-coded Risks / Wins panels.

import { useMemo, useState } from "react";
import type { AiResult, Settings, Ticket } from "../types";
import { api } from "../lib/api";
import { Button, Card } from "./ui";
import { isExport } from "../state/bootData";
import { TicketsModal } from "./TicketsModal";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckCircleIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ConfirmationNumberIcon from "@mui/icons-material/ConfirmationNumberOutlined";

// Solid tint of a token color over the surface (works in both themes; no opacity guesswork).
const mix = (color: string, pct: number, base = "var(--surface)") => `color-mix(in srgb, ${color} ${pct}%, ${base})`;

export function AiAnalysis(props: {
  tickets: Ticket[];
  settings: Settings;
  result: AiResult | null;
  analyzedCount: number | null;
  stale: boolean;
  onResult: (r: AiResult) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [openTheme, setOpenTheme] = useState<number | null>(null);
  const exportMode = isExport();
  const r = props.result;

  const byId = useMemo(() => new Map(props.tickets.map((t) => [t.id, t])), [props.tickets]);

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.analyze(props.tickets.map((t) => t.id));
      props.onResult(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const actionLabel = busy ? "Analyzing…" : !r ? "Run analysis" : props.stale ? "Regenerate" : "Re-run";
  const actionVariant: "primary" | "outline" = !r || props.stale ? "primary" : "outline";

  const statusChip = r && !props.stale && !exportMode && (
    <span className="inline-flex items-center gap-1 text-xs text-[var(--closed)]">
      <CheckCircleIcon sx={{ fontSize: 15 }} /> Up to date · {props.analyzedCount ?? props.tickets.length} tickets
    </span>
  );

  const themeTickets = (idx: number): Ticket[] =>
    ((r?.themes?.[idx]?.ticketIds ?? []).map((id) => byId.get(id)).filter(Boolean) as Ticket[]);

  return (
    <Card
      title="AI impact analysis"
      right={
        !exportMode && (
          <div className="flex items-center gap-3">
            {statusChip}
            <Button variant={actionVariant} onClick={run} disabled={busy || props.tickets.length === 0}>
              <AutoAwesomeIcon fontSize="small" /> {actionLabel}
            </Button>
          </div>
        )
      }
    >
      {err && <p className="text-sm text-[var(--open)] mb-2">{err}</p>}

      {/* Stale banner */}
      {r && props.stale && !exportMode && (
        <div
          className="flex items-start gap-2 mb-4 rounded-lg px-3 py-2 border"
          style={{ background: mix("var(--open)", 10), borderColor: mix("var(--open)", 40, "var(--border)") }}
        >
          <WarningAmberIcon sx={{ fontSize: 18 }} className="text-[var(--open)] mt-0.5" />
          <div className="text-sm text-[var(--fg)]">
            Filters changed since this analysis. It covers <strong>{props.analyzedCount ?? "?"}</strong> tickets; the current
            view has <strong>{props.tickets.length}</strong>.{" "}
            <button onClick={run} disabled={busy} className="text-[var(--primary)] hover:underline font-medium">
              Regenerate
            </button>{" "}
            to match.
          </div>
        </div>
      )}

      {!r && !busy && (
        <div className="text-sm text-[var(--muted)] py-10 text-center max-w-xl mx-auto">
          <AutoAwesomeIcon sx={{ fontSize: 34 }} className="text-[var(--primary)] opacity-70" />
          <p className="mt-2">
            Generate an executive summary, themes, and risks &amp; wins over the <strong>{props.tickets.length}</strong>{" "}
            tickets currently in view.
          </p>
          <p className="mt-1 text-xs">
            {exportMode
              ? "No AI analysis was included in this export."
              : props.settings.ai.enabled
                ? "Runs only when you click — switching tabs or changing filters never spends tokens on its own."
                : "AI is disabled in Settings; this will produce a deterministic (non-AI) summary."}
          </p>
        </div>
      )}

      {busy && <p className="text-sm text-[var(--muted)] py-10 text-center">Analyzing {props.tickets.length} tickets…</p>}

      {r && !busy && (
        <div className={`flex flex-col gap-5 ${props.stale ? "opacity-60" : ""}`}>
          {/* Executive summary hero */}
          <div
            className="rounded-xl p-5 flex items-start gap-3 border"
            style={{ background: mix("var(--primary)", 8), borderColor: mix("var(--primary)", 30, "var(--border)") }}
          >
            <AutoAwesomeIcon className="text-[var(--primary)] mt-0.5" />
            <div>
              <div className="text-[11px] uppercase tracking-wide text-[var(--primary)] font-semibold">Executive summary</div>
              <h3 className="text-lg font-semibold text-[var(--fg)] leading-snug mt-0.5">{r.headline}</h3>
            </div>
          </div>

          {/* TL;DR */}
          {r.tldr?.length > 0 && (
            <div>
              <SectionLabel>Key points</SectionLabel>
              <ul className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 space-y-2">
                {r.tldr.map((x, i) => (
                  <li key={i} className="flex gap-2 text-sm text-[var(--fg)]">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--primary)] shrink-0" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Themes */}
          {r.themes?.length > 0 && (
            <div>
              <SectionLabel>Themes · click to see tickets</SectionLabel>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {r.themes.map((t, i) => {
                  const available = themeTickets(i).length;
                  return (
                    <button
                      key={i}
                      onClick={() => setOpenTheme(i)}
                      className="group text-left rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 hover:border-[var(--primary)] hover:shadow-md transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--fg)]">{t.name}</span>
                        <span
                          className="shrink-0 inline-flex items-center justify-center min-w-[2.25rem] h-7 px-2 rounded-full text-sm font-bold tabular-nums text-[var(--primary)]"
                          style={{ background: mix("var(--primary)", 14) }}
                        >
                          {t.ticketIds?.length ?? 0}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted)] mt-1 line-clamp-2">{t.description}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)]">
                        <ConfirmationNumberIcon sx={{ fontSize: 14 }} />
                        View {available || t.ticketIds?.length || 0} tickets
                        <ArrowForwardIcon sx={{ fontSize: 14 }} className="group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Risks & Wins */}
          <div className="grid md:grid-cols-2 gap-4">
            <ImpactPanel title="Risks" items={r.risks} color="var(--open)" icon={<WarningAmberIcon sx={{ fontSize: 18 }} />} />
            <ImpactPanel title="Wins" items={r.wins} color="var(--closed)" icon={<CheckCircleIcon sx={{ fontSize: 18 }} />} />
          </div>

          {(r.note || r.generatedBy) && (
            <p className="text-[11px] text-[var(--muted)] border-t border-[var(--border)] pt-2">
              {r.generatedBy === "deterministic"
                ? "Generated deterministically (no AI key). "
                : r.generatedBy
                  ? `Generated by ${r.generatedBy}. `
                  : ""}
              {r.note}
            </p>
          )}
        </div>
      )}

      {openTheme != null && r?.themes?.[openTheme] && (
        <TicketsModal
          title={r.themes[openTheme].name}
          subtitle={r.themes[openTheme].description}
          tickets={themeTickets(openTheme)}
          settings={props.settings}
          onClose={() => setOpenTheme(null)}
        />
      )}
    </Card>
  );
}

function SectionLabel(props: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)] mb-2">{props.children}</h3>;
}

function ImpactPanel(props: { title: string; items: string[]; color: string; icon: React.ReactNode }) {
  return (
    <div
      className="rounded-xl border p-4"
      style={{ background: mix(props.color, 7), borderColor: mix(props.color, 35, "var(--border)") }}
    >
      <div className="flex items-center gap-2 mb-2">
        <span style={{ color: props.color }} className="flex items-center">
          {props.icon}
        </span>
        <h4 className="text-sm font-semibold text-[var(--fg)]">{props.title}</h4>
        <span className="text-xs text-[var(--muted)] tabular-nums">{props.items?.length ?? 0}</span>
      </div>
      {props.items?.length ? (
        <ul className="space-y-1.5">
          {props.items.map((x, i) => (
            <li key={i} className="flex gap-2 text-sm text-[var(--fg)]">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: props.color }} />
              {x}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--muted)]">None identified.</p>
      )}
    </div>
  );
}
