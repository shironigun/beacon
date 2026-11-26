// Settings panel. Opens as a right-hand drawer and can expand to full screen. A left tab rail
// selects a section; the content pane shows that section's settings grouped into cards.
//
// Visual layering (so the eye can parse structure at a glance):
//   • tab rail    → --surface-2  (a distinct navigation strip)
//   • content pane→ --bg         (recessed working area)
//   • group cards → --surface-2  (raised, bordered containers)  ... on the recessed pane
//   • inputs      → --surface    (pop out against the card)
//
// The PAT/API key are write-only from the UI's point of view: the backend masks them on GET and
// preserves the stored value when we send "" back.

import { useEffect, useMemo, useRef, useState } from "react";
import type { AiProvider, Settings, Snapshot } from "../types";
import { api } from "../lib/api";
import { Button, Field, inputClass, Segmented } from "./ui";
import { contextsFor, EFFORTS, fmtTokens, MODELS } from "../lib/models";
import { ChipInput } from "./ChipInput";
import { Select } from "./Select";
import { UsagePanel } from "./UsagePanel";
import { UsersPanel } from "./UsersPanel";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import SaveIcon from "@mui/icons-material/Save";
import AddIcon from "@mui/icons-material/Add";
import CloudIcon from "@mui/icons-material/CloudQueue";
import GroupIcon from "@mui/icons-material/GroupOutlined";
import CategoryIcon from "@mui/icons-material/CategoryOutlined";
import SellIcon from "@mui/icons-material/SellOutlined";
import AccountTreeIcon from "@mui/icons-material/AccountTreeOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ManageAccountsIcon from "@mui/icons-material/ManageAccountsOutlined";
import ReceiptIcon from "@mui/icons-material/ReceiptLongOutlined";
import LockIcon from "@mui/icons-material/LockOutlined";
import FileDownloadIcon from "@mui/icons-material/FileDownloadOutlined";
import FileUploadIcon from "@mui/icons-material/FileUploadOutlined";

export type TabKey = "connection" | "roster" | "work" | "features" | "products" | "ai" | "usage" | "users";

// A raised card grouping one set of settings. Sits on the recessed content pane.
function Panel(props: { title?: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] shadow-sm p-4 md:p-5 mb-4">
      {props.title && (
        <div className="mb-3 pb-2 border-b border-[var(--border)]">
          <h3 className="text-sm font-semibold text-[var(--fg)]">{props.title}</h3>
          {props.desc && <p className="text-xs text-[var(--muted)] mt-0.5">{props.desc}</p>}
        </div>
      )}
      {props.children}
    </section>
  );
}

// The big pane title (sits directly on the pane, above the cards).
function TabHeading(props: { title: string; desc?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-semibold text-[var(--fg)]">{props.title}</h2>
      {props.desc && <p className="text-sm text-[var(--muted)] mt-0.5">{props.desc}</p>}
    </div>
  );
}

export function SettingsPanel(props: {
  settings: Settings;
  snapshot: Snapshot | null;
  onClose: () => void;
  onSaved: (s: Settings) => void;
  onRefreshed: () => void;
  isAdmin: boolean;
  currentUser: string;
  demo?: boolean; // sample-data demo: changes apply in memory only, no API calls
  tab?: TabKey; // lets the guided tour open a specific tab
}) {
  // Local working copy; committed only on Save.
  const [draft, setDraft] = useState<Settings>(() => structuredClone(props.settings));
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [tab, setTab] = useState<TabKey>(props.tab ?? "connection");
  useEffect(() => {
    if (props.tab) setTab(props.tab);
  }, [props.tab]);
  const fileInput = useRef<HTMLInputElement>(null);
  const isAdmin = props.isAdmin;

  useEffect(() => {
    setDraft(structuredClone(props.settings));
  }, [props.settings]);

  // Esc closes the panel (plus the drawer backdrop). Ignore Esc while a native <select> is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if ((e.target as HTMLElement | null)?.tagName === "SELECT") return;
      props.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);

  const patch = (fn: (d: Settings) => void) =>
    setDraft((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });

  // Types/states known to the board: union of discovered (from snapshot) and configured.
  const discoveredTypes = props.snapshot?.discoveredTypes ?? [];
  const allTypes = [...new Set([...discoveredTypes, ...draft.workItemTypes])];
  const discoveredStates = props.snapshot?.discoveredStates ?? [];
  const allStates = [...new Set([...discoveredStates, ...Object.keys(draft.stateMap)])];

  // Distinct tags present on the pulled ADO work items — used to autocomplete feature-area tags.
  const boardTags = useMemo(
    () =>
      [...new Set((props.snapshot?.tickets ?? []).flatMap((t) => t.tags ?? []))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [props.snapshot]
  );

  const save = async () => {
    setSaving(true);
    setErr(null);
    setMsg(null);
    if (props.demo) {
      props.onSaved(draft);
      setMsg("Applied to this demo only. Nothing is saved.");
      setSaving(false);
      return;
    }
    try {
      const saved = await api.putSettings(draft);
      props.onSaved(saved);
      setMsg("Saved.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    setErr(null);
    setMsg(null);
    try {
      await api.putSettings(draft); // persist first so the refresh uses the current config
      const res = await api.refresh();
      setMsg(`Pulled ${res.ticketCount.toLocaleString()} tickets.`);
      props.onRefreshed();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setRefreshing(false);
    }
  };

  // Back up the current config to a JSON file. Secrets (PAT / API key) are intentionally
  // blanked — the backup is portable config, and secrets live in the env / stored server-side.
  const exportSettings = () => {
    const data = structuredClone(draft);
    data.ado.pat = "";
    data.ai.apiKey = "";
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beacon-settings-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setMsg("Settings exported.");
  };

  // Restore config from a backup file into the working copy (not saved until you click Save).
  // Secret fields stay blank so the stored PAT / key are preserved on Save.
  const importSettings = (file: File) => {
    setErr(null);
    setMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const inc = JSON.parse(String(reader.result));
        setDraft((prev) => ({
          ...prev,
          ado: { ...prev.ado, ...(inc.ado ?? {}), pat: "" },
          roster: inc.roster ?? prev.roster,
          workItemTypes: inc.workItemTypes ?? prev.workItemTypes,
          defectTypes: inc.defectTypes ?? prev.defectTypes,
          supportTypes: inc.supportTypes ?? prev.supportTypes,
          stateMap: inc.stateMap ?? prev.stateMap,
          featureRules: inc.featureRules ?? prev.featureRules,
          products: inc.products ?? prev.products,
          ai: { ...prev.ai, ...(inc.ai ?? {}), apiKey: "" },
        }));
        setMsg("Settings imported — review, then Save to apply.");
      } catch {
        setErr("Couldn't read that file — is it a Beacon settings export?");
      }
    };
    reader.readAsText(file);
  };

  const test = async () => {
    setErr(null);
    setMsg(null);
    if (props.demo) {
      setMsg(`Demo connection OK (${(props.snapshot?.ticketCount ?? 0).toLocaleString()} items visible).`);
      return;
    }
    try {
      const res = await api.testConnection();
      setMsg(res.ok ? `Connection OK${res.count != null ? ` (${res.count} items visible)` : ""}.` : res.detail ?? "Failed.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: "connection", label: "Connection", icon: <CloudIcon fontSize="small" /> },
    { key: "roster", label: "Support roster", icon: <GroupIcon fontSize="small" /> },
    { key: "work", label: "Work items & states", icon: <CategoryIcon fontSize="small" /> },
    { key: "features", label: "Feature areas", icon: <SellIcon fontSize="small" /> },
    { key: "products", label: "Products", icon: <AccountTreeIcon fontSize="small" /> },
    { key: "ai", label: "AI analysis", icon: <AutoAwesomeIcon fontSize="small" /> },
    // Usage logs are admin-only.
    ...(isAdmin
      ? [
          { key: "usage" as TabKey, label: "Usage logs", icon: <ReceiptIcon fontSize="small" /> },
          { key: "users" as TabKey, label: "Users", icon: <ManageAccountsIcon fontSize="small" /> },
        ]
      : []),
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {!fullscreen && <div className="absolute inset-0 bg-black/40" onClick={props.onClose} />}
      <div
        className={`relative h-full flex flex-col bg-[var(--surface)] border-l border-[var(--border)] overflow-hidden transition-[width] duration-150 ${
          fullscreen ? "w-full" : "w-[min(52rem,100vw)]"
        }`}
      >
        <header className="bg-[var(--surface)] border-b border-[var(--border)] px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-base font-semibold text-[var(--fg)]">Settings</h2>
            <span className="text-[11px] text-[var(--muted)] whitespace-nowrap">Esc to close</span>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--closed)]" title="You have admin access">
                <LockIcon sx={{ fontSize: 13 }} /> Admin
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {(msg || err) && <span className={`text-xs ${err ? "text-[var(--open)]" : "text-[var(--closed)]"}`}>{err ?? msg}</span>}
            <Button onClick={test}>Test</Button>
            {!props.demo && (
              <Button onClick={refresh} disabled={refreshing}>
                <RefreshIcon fontSize="small" /> {refreshing ? "Refreshing…" : "Refresh from ADO"}
              </Button>
            )}
            <Button variant="primary" onClick={save} disabled={saving} data-tour="settings-save">
              <SaveIcon fontSize="small" /> {saving ? "Saving…" : "Save"}
            </Button>
            <Button variant="ghost" onClick={exportSettings} title="Export settings (backup, no secrets)">
              <FileDownloadIcon fontSize="small" />
            </Button>
            <Button variant="ghost" onClick={() => fileInput.current?.click()} title="Import settings from a backup file">
              <FileUploadIcon fontSize="small" />
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importSettings(f);
                e.target.value = ""; // allow re-importing the same file
              }}
            />
            <Button variant="ghost" onClick={() => setFullscreen((f) => !f)} title={fullscreen ? "Exit full screen" : "Expand to full screen"}>
              {fullscreen ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
            </Button>
          </div>
        </header>

        <div className="flex flex-1 min-h-0">
          {/* Tab rail */}
          <nav className="w-56 shrink-0 border-r border-[var(--border)] bg-[var(--surface-2)] overflow-y-auto p-2 flex flex-col gap-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                data-tour={`settings-${t.key}`}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm text-left transition-colors ${
                  tab === t.key
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                    : "text-[var(--fg)] hover:bg-[var(--surface)]"
                }`}
              >
                {t.icon}
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </nav>

          {/* Content pane (recessed) */}
          <div className="flex-1 min-w-0 overflow-y-auto bg-[var(--bg)] px-6 py-5">
            <div className="max-w-4xl">
              {tab === "connection" && (
                <>
                  <TabHeading title="Azure DevOps connection" desc="Where Beacon pulls your board from. The token is stored locally and masked here." />
                  <Panel>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <Field label="Organization">
                        <input className={inputClass()} value={draft.ado.organization} onChange={(e) => patch((d) => (d.ado.organization = e.target.value))} />
                      </Field>
                      <Field label="Project">
                        <input className={inputClass()} value={draft.ado.project} onChange={(e) => patch((d) => (d.ado.project = e.target.value))} />
                      </Field>
                      <Field label="Area path">
                        <input className={inputClass()} value={draft.ado.areaPath} onChange={(e) => patch((d) => (d.ado.areaPath = e.target.value))} />
                      </Field>
                      <Field label="Personal access token">
                        <input
                          type="password"
                          className={inputClass()}
                          placeholder={draft.ado.hasPat ? "•••••• (stored)" : draft.ado.patFromEnv ? "from ADOACCESS_PAT env" : "paste PAT"}
                          value={draft.ado.pat}
                          onChange={(e) => patch((d) => (d.ado.pat = e.target.value))}
                        />
                      </Field>
                      <Field label="Token expires on">
                        <input
                          type="date"
                          className={inputClass()}
                          title="Copy the expiry date from Azure DevOps > Personal access tokens. Beacon warns admins 7 days before it."
                          value={draft.ado.patExpiresOn ?? ""}
                          onChange={(e) => patch((d) => (d.ado.patExpiresOn = e.target.value))}
                        />
                      </Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-[var(--fg)] mt-4">
                      <input type="checkbox" checked={draft.ado.includeChildren} onChange={(e) => patch((d) => (d.ado.includeChildren = e.target.checked))} />
                      Include child area paths
                    </label>
                  </Panel>
                </>
              )}

              {tab === "roster" && (
                <>
                  <TabHeading title="Support roster" desc="Email is the join key — display names change, addresses don't." />
                  <Panel>
                    <Button className="mb-3" onClick={() => patch((d) => d.roster.unshift({ name: "", email: "" }))}>
                      <AddIcon fontSize="small" /> Add member
                    </Button>
                    <div className="flex flex-col gap-2">
                      {draft.roster.map((m, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <input className={`${inputClass()} flex-1`} placeholder="Display name" value={m.name} onChange={(e) => patch((d) => (d.roster[i].name = e.target.value))} />
                          <input
                            className={`${inputClass()} flex-1`}
                            placeholder="name@company.com"
                            value={m.email}
                            onChange={(e) => patch((d) => (d.roster[i].email = e.target.value))}
                          />
                          <button className="text-[var(--open)] px-1 hover:opacity-80 flex items-center" onClick={() => patch((d) => d.roster.splice(i, 1))} title="Remove">
                            <DeleteOutlineIcon fontSize="small" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </Panel>
                </>
              )}

              {tab === "work" && (
                <>
                  <TabHeading title="Work items & states" desc="What Beacon pulls from the board and how each type and state is interpreted." />

                  <Panel title="Types & Defect/Support mapping" desc="Which types to pull, and how the Defect / Support toggle maps to them.">
                    <div className="flex flex-col gap-1">
                      {allTypes.map((t) => (
                        <div key={t} className="flex items-center gap-4 text-sm py-1.5 border-b border-[var(--border)] last:border-0">
                          <label className="flex items-center gap-2 w-44 text-[var(--fg)]">
                            <input
                              type="checkbox"
                              checked={draft.workItemTypes.includes(t)}
                              onChange={(e) =>
                                patch((d) => {
                                  d.workItemTypes = e.target.checked ? [...new Set([...d.workItemTypes, t])] : d.workItemTypes.filter((x) => x !== t);
                                })
                              }
                            />
                            <span className="font-medium">{t}</span>
                          </label>
                          <label className="flex items-center gap-1 text-[var(--muted)]">
                            <input
                              type="checkbox"
                              checked={draft.defectTypes.includes(t)}
                              onChange={(e) =>
                                patch((d) => {
                                  d.defectTypes = e.target.checked ? [...new Set([...d.defectTypes, t])] : d.defectTypes.filter((x) => x !== t);
                                })
                              }
                            />
                            Defect
                          </label>
                          <label className="flex items-center gap-1 text-[var(--muted)]">
                            <input
                              type="checkbox"
                              checked={draft.supportTypes.includes(t)}
                              onChange={(e) =>
                                patch((d) => {
                                  d.supportTypes = e.target.checked ? [...new Set([...d.supportTypes, t])] : d.supportTypes.filter((x) => x !== t);
                                })
                              }
                            />
                            Support
                          </label>
                        </div>
                      ))}
                    </div>
                  </Panel>

                  <Panel title="State mapping" desc="Defect and Bug use different state machines — map each state to Open or Closed.">
                    <div className={`grid grid-cols-2 gap-2 ${fullscreen ? "lg:grid-cols-3" : ""}`}>
                      {allStates.map((s) => (
                        <div key={s} className="flex items-center justify-between gap-2 text-sm border border-[var(--border)] rounded-lg px-3 py-1.5 bg-[var(--surface)]">
                          <span className="text-[var(--fg)]">{s}</span>
                          <Select
                            value={draft.stateMap[s] ?? "open"}
                            onChange={(v) => patch((d) => (d.stateMap[s] = v as "open" | "closed"))}
                            minWidth="7rem"
                            align="right"
                            options={[
                              { value: "open", label: "Open" },
                              { value: "closed", label: "Closed" },
                            ]}
                          />
                        </div>
                      ))}
                    </div>
                  </Panel>
                </>
              )}

              {tab === "features" && (
                <>
                  <TabHeading title="Feature areas" desc="Comma-separated tags and title keywords drive the deterministic classifier." />
                  <Panel>
                    <Button className="mb-3" onClick={() => patch((d) => d.featureRules.unshift({ area: "New area", tags: [], keywords: [] }))}>
                      <AddIcon fontSize="small" /> Add feature area
                    </Button>
                    <div className={`grid grid-cols-1 gap-2 ${fullscreen ? "xl:grid-cols-2" : ""}`}>
                      {draft.featureRules.map((r, i) => (
                        <div key={i} className="border border-[var(--border)] rounded-lg p-2.5 flex flex-col gap-1.5 bg-[var(--surface)]">
                          <div className="flex items-center gap-2">
                            <input className={`${inputClass()} flex-1 font-medium`} value={r.area} onChange={(e) => patch((d) => (d.featureRules[i].area = e.target.value))} />
                            <button className="text-[var(--open)] px-1 hover:opacity-80 flex items-center" onClick={() => patch((d) => d.featureRules.splice(i, 1))} title="Remove">
                              <DeleteOutlineIcon fontSize="small" />
                            </button>
                          </div>
                          <ChipInput
                            label="Tags"
                            placeholder="add tag, press Enter…"
                            values={r.tags}
                            suggestions={boardTags}
                            onChange={(vals) => patch((d) => (d.featureRules[i].tags = vals))}
                          />
                          <ChipInput
                            label="Title keywords"
                            placeholder="add keyword, press Enter…"
                            values={r.keywords}
                            onChange={(vals) => patch((d) => (d.featureRules[i].keywords = vals))}
                          />
                        </div>
                      ))}
                    </div>
                  </Panel>
                </>
              )}

              {tab === "products" && (
                <>
                  <TabHeading
                    title="Products (dependencies)"
                    desc="Optional. Group tickets by the products they touch — for cross-team dependencies such as a partner system or another team's service. A ticket is attributed to a product when any of its ADO tags contains one of the product's tokens (case-insensitive)."
                  />
                  <Panel>
                    <Button className="mb-3" onClick={() => patch((d) => d.products.unshift({ name: "New product", tags: [] }))}>
                      <AddIcon fontSize="small" /> Add product
                    </Button>
                    <div className={`grid grid-cols-1 gap-2 ${fullscreen ? "xl:grid-cols-2" : ""}`}>
                      {draft.products.map((p, i) => (
                        <div key={i} className="border border-[var(--border)] rounded-lg p-2.5 flex flex-col gap-1.5 bg-[var(--surface)]">
                          <div className="flex items-center gap-2">
                            <input
                              className={`${inputClass()} flex-1 font-medium`}
                              value={p.name}
                              onChange={(e) => patch((d) => (d.products[i].name = e.target.value))}
                            />
                            <button
                              className="text-[var(--open)] px-1 hover:opacity-80 flex items-center"
                              onClick={() => patch((d) => d.products.splice(i, 1))}
                              title="Remove"
                            >
                              <DeleteOutlineIcon fontSize="small" />
                            </button>
                          </div>
                          <ChipInput
                            label="Tags (matches tickets whose tags contain any of these)"
                            placeholder="add tag, press Enter…"
                            values={p.tags}
                            suggestions={boardTags}
                            onChange={(vals) => patch((d) => (d.products[i].tags = vals))}
                          />
                        </div>
                      ))}
                      {draft.products.length === 0 && (
                        <p className="text-sm text-[var(--muted)]">No products yet. Add one to see a per-product breakdown on the Summary tab.</p>
                      )}
                    </div>
                  </Panel>
                </>
              )}

              {tab === "ai" && (
                <>
                  <TabHeading title="AI analysis" desc="Optional. Without a provider configured, the AI section still produces a deterministic summary." />

                  <label className="flex items-center gap-3 text-sm text-[var(--fg)] mb-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 cursor-pointer">
                    <input type="checkbox" checked={draft.ai.enabled} onChange={(e) => patch((d) => (d.ai.enabled = e.target.checked))} />
                    <span className="font-medium">Enable Claude analysis</span>
                  </label>

                  <Panel title="Provider & credentials">
                    <Field label="Provider">
                      <Segmented
                        value={draft.ai.provider}
                        onChange={(v: AiProvider) => patch((d) => (d.ai.provider = v))}
                        options={[
                          { value: "api", label: "API key" },
                          { value: "cli", label: "Local Claude CLI" },
                        ]}
                      />
                    </Field>
                    <div className="mt-3 max-w-md">
                      {draft.ai.provider === "api" ? (
                        isAdmin ? (
                          <Field label="Claude API key">
                            <input
                              type="password"
                              className={inputClass()}
                              placeholder={draft.ai.hasKey ? "•••••• (stored)" : "sk-ant-…"}
                              value={draft.ai.apiKey}
                              onChange={(e) => patch((d) => (d.ai.apiKey = e.target.value))}
                            />
                          </Field>
                        ) : (
                          <div className="text-sm text-[var(--muted)] flex items-center gap-2">
                            <LockIcon sx={{ fontSize: 16 }} />
                            <span>
                              The Claude API key is {draft.ai.hasKey ? "configured" : "not set"} and managed by an admin.
                            </span>
                          </div>
                        )
                      ) : (
                        <Field label="Claude CLI command / path">
                          <input className={inputClass()} placeholder="claude" value={draft.ai.cliPath} onChange={(e) => patch((d) => (d.ai.cliPath = e.target.value))} />
                        </Field>
                      )}
                    </div>
                    {draft.ai.provider === "cli" && (
                      <p className="text-[11px] text-[var(--muted)] mt-3">
                        Uses the Claude Code CLI already installed and signed in on this machine — no API key needed. Make sure <code>{draft.ai.cliPath || "claude"}</code> runs from a terminal first.
                      </p>
                    )}
                    {!props.demo && <AiKeyChecker />}
                  </Panel>

                  <Panel title="Model & reasoning">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <Field label="Model">
                        <Select
                          value={MODELS.some((m) => m.id === draft.ai.model) ? draft.ai.model : "__custom__"}
                          onChange={(v) =>
                            patch((d) => {
                              const id = v === "__custom__" ? "" : v;
                              d.ai.model = id;
                              const ctx = contextsFor(id);
                              if (!ctx.includes(d.ai.contextWindow)) d.ai.contextWindow = ctx[0];
                            })
                          }
                          options={[
                            ...MODELS.map((m) => ({ value: m.id, label: `${m.label} · ${fmtTokens(m.maxOutput)} out` })),
                            { value: "__custom__", label: "Custom…" },
                          ]}
                        />
                      </Field>

                      {contextsFor(draft.ai.model).length > 1 && (
                        <Field label="Context window">
                          <Segmented
                            size="sm"
                            value={String(draft.ai.contextWindow)}
                            onChange={(v) => patch((d) => (d.ai.contextWindow = Number(v)))}
                            options={contextsFor(draft.ai.model).map((c) => ({ value: String(c), label: fmtTokens(c) }))}
                          />
                        </Field>
                      )}
                    </div>

                    {!MODELS.some((m) => m.id === draft.ai.model) && (
                      <div className="mt-3 max-w-md">
                        <Field label="Custom model id">
                          <input className={inputClass()} placeholder="e.g. claude-opus-4-8" value={draft.ai.model} onChange={(e) => patch((d) => (d.ai.model = e.target.value))} />
                        </Field>
                      </div>
                    )}

                    {draft.ai.provider === "cli" && (
                      <div className="mt-3">
                        <Field label="Reasoning effort">
                          <div className="flex flex-col gap-1">
                            <Segmented size="sm" value={draft.ai.effort} onChange={(v) => patch((d) => (d.ai.effort = v))} options={EFFORTS.map((e) => ({ value: e.value, label: e.label }))} />
                            <span className="text-[11px] text-[var(--muted)]">
                              {EFFORTS.find((e) => e.value === draft.ai.effort)?.hint} Passed to the CLI as <code>--effort {draft.ai.effort}</code>.
                            </span>
                          </div>
                        </Field>
                      </div>
                    )}
                  </Panel>
                </>
              )}

              {tab === "usage" && isAdmin && (
                <>
                  <TabHeading title="Usage logs" desc="AI runs recorded on this server — tokens and an estimated cost per run. Admin only." />
                  <UsagePanel />
                </>
              )}

              {tab === "users" && isAdmin && (
                <>
                  <TabHeading title="Users" desc="Manage who can sign in and who has admin rights. Admin only." />
                  <UsersPanel currentUser={props.currentUser} />
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AiKeyChecker() {
  const [status, setStatus] = useState<{ ok: boolean; model?: string; provider?: string; error?: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    setStatus(null);
    try {
      const result = await api.checkAiKey();
      setStatus(result);
    } catch (e: unknown) {
      setStatus({ ok: false, error: e instanceof Error ? e.message : "Request failed" });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mt-4 flex items-center gap-3 flex-wrap">
      <Button onClick={check} disabled={checking}>
        {checking ? "Checking…" : "Test AI connection"}
      </Button>
      {status && (
        <span className={`text-sm font-medium ${status.ok ? "text-[var(--closed)]" : "text-[var(--open)]"}`}>
          {status.ok
            ? `✓ Connected · ${status.model ?? status.provider}`
            : `✗ ${status.error ?? "Connection failed"}`}
        </span>
      )}
    </div>
  );
}

