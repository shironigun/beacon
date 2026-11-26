import { useCallback, useEffect, useMemo, useState } from "react";
import type { AdoStatus, AiResult, RefreshJob } from "./types";
import { useRefreshJob } from "./state/useRefreshJob";
import { RefreshBar, RefreshToast, refreshLabel } from "./components/RefreshProgress";
import { assessHealth, FreshnessBadge, HealthBanner } from "./components/DataHealth";
import { useSnapshot } from "./state/useSnapshot";
import { useFilters } from "./state/useFilters";
import { useRoute } from "./state/useRoute";
import { bootData, DEMO_SETTING, exitDemo, isDemo, isExport } from "./state/bootData";
import { simulateRefresh } from "./demo/demoData";
import { HelpMenu, Tour, WelcomeChoice, type TourStep } from "./components/Tour";
import type { TabKey } from "./components/SettingsPanel";
import { api, type AuthUser } from "./lib/api";
import { applyFilters, byFeature, byMember, filterByProducts, pickGrain, summarize, ticketSignature, trend } from "./lib/metrics";
import { Button, Card } from "./components/ui";
import { FilterBar } from "./components/FilterBar";
import { StatTiles } from "./components/StatTiles";
import { TrendChart } from "./components/TrendChart";
import { MemberTable } from "./components/MemberTable";
import { FeatureBars } from "./components/FeatureBars";
import { ProductStats } from "./components/ProductStats";
import { TicketTable } from "./components/TicketTable";
import { WiqlPopover } from "./components/WiqlPopover";
import { AiAnalysis } from "./components/AiAnalysis";
import { SettingsPanel } from "./components/SettingsPanel";
import { ExportButton } from "./components/ExportButton";
import { EmptyState } from "./components/EmptyState";
import { Login } from "./components/Login";
import { SideNav } from "./components/SideNav";
import RefreshIcon from "@mui/icons-material/Refresh";
import SettingsIcon from "@mui/icons-material/Settings";
import LightModeIcon from "@mui/icons-material/LightMode";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import LogoutIcon from "@mui/icons-material/Logout";
import VisibilityIcon from "@mui/icons-material/VisibilityOutlined";
import AdminIcon from "@mui/icons-material/AdminPanelSettingsOutlined";

function useDarkMode(): [boolean, () => void] {
  const [dark, setDark] = useState(() => {
    const stored = typeof localStorage !== "undefined" ? localStorage.getItem("beacon-theme") : null;
    if (stored) return stored === "dark";
    return typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches;
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("beacon-theme", dark ? "dark" : "light");
    } catch {
      /* file:// export — localStorage may be unavailable */
    }
  }, [dark]);
  return [dark, () => setDark((d) => !d)];
}

export default function App() {
  const exportMode = isExport();
  const demo = isDemo();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(exportMode);
  const app = useSnapshot(exportMode || !!user);
  const fapi = useFilters();
  const detailFapi = useFilters();
  const [route, navigate] = useRoute();
  const [dark, toggleDark] = useDarkMode();
  const [showSettings, setShowSettings] = useState(false);
  // The AI result is stamped with the signature + size of the ticket set it was run on, so we
  // can detect when the current filter selection no longer matches it (stale) without ever
  // auto-running the model.
  const [aiState, setAiState] = useState<{ result: AiResult; sig: string | null; count: number } | null>(
    bootData()?.ai ? { result: bootData()!.ai!, sig: null, count: 0 } : null
  );
  const [adoStatus, setAdoStatus] = useState<AdoStatus | null>(null);
  const [finishedJob, setFinishedJob] = useState<RefreshJob | null>(null);
  const [tourAt, setTourAt] = useState<number | null>(null);
  const [settingsTab, setSettingsTab] = useState<TabKey | undefined>(undefined);
  // Welcome choice (tour or explore): every time the demo opens, and on a user's first login.
  const [welcome, setWelcome] = useState(demo);

  const settings = app.settings;
  const snapshot = app.snapshot;
  const health = assessHealth(adoStatus, settings?.ado.patExpiresOn, snapshot?.generatedAt);

  // Status failures are non-fatal: without it we still show freshness by age and PAT expiry.
  const reloadStatus = () => api.status().then(setAdoStatus).catch(() => {});
  useEffect(() => {
    if (!exportMode && user) reloadStatus();
  }, [exportMode, user]);

  // Shared background refresh: whoever started it, every open dashboard follows its progress and
  // reloads the data when it finishes.
  const liveJob = useRefreshJob(!exportMode && !!user, (job) => {
    setFinishedJob(job);
    reloadStatus();
    if (job.state === "done") app.reloadSnapshot();
  });
  const [demoJob, setDemoJob] = useState<RefreshJob | null>(null);
  const refreshJob = demo ? demoJob : liveJob;
  const refreshing = refreshJob?.state === "running";
  const closeToast = useCallback(() => setFinishedJob(null), []);

  const filtered = useMemo(() => {
    if (!snapshot || !settings) return [];
    return applyFilters(snapshot.tickets, fapi.filters, settings);
  }, [snapshot, settings, fapi.filters]);

  // Product filter narrows the ticket set for all metrics except the product bar itself (which
  // always shows all products for comparison, highlighting the selected ones).
  const productFiltered = useMemo(
    () => filterByProducts(filtered, fapi.filters.products, settings?.products ?? []),
    [filtered, fapi.filters.products, settings?.products]
  );

  const summary = useMemo(() => summarize(productFiltered), [productFiltered]);
  const members = useMemo(() => byMember(productFiltered), [productFiltered]);
  const features = useMemo(() => byFeature(productFiltered), [productFiltered]);
  const grain = useMemo(() => pickGrain(productFiltered), [productFiltered]);
  const trendPoints = useMemo(() => trend(productFiltered, grain), [productFiltered, grain]);
  const currentSig = useMemo(() => ticketSignature(productFiltered), [productFiltered]);
  const aiStale = aiState != null && aiState.sig != null && aiState.sig !== currentSig;

  // Detail module has its own independent filter state — applies to the full snapshot.
  const detailFiltered = useMemo(
    () => (snapshot && settings ? applyFilters(snapshot.tickets, detailFapi.filters, settings) : []),
    [snapshot, detailFapi.filters, settings]
  );

  useEffect(() => {
    if (exportMode || DEMO_SETTING === "only") return; // "only" builds have no backend
    let cancelled = false;
    api
      .me()
      .then((u) => !cancelled && setUser(u))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setAuthChecked(true));
    const onExpire = () => setUser(null);
    window.addEventListener("beacon-auth-expired", onExpire);
    return () => {
      cancelled = true;
      window.removeEventListener("beacon-auth-expired", onExpire);
    };
  }, [exportMode]);

  // shortcut: "tour seen" is remembered per browser; move it to the user record if people
  // switch devices often.
  const seenKey = user ? `beacon-tour-seen:${user.username}` : null;
  useEffect(() => {
    if (!seenKey) return;
    try {
      if (!localStorage.getItem(seenKey)) setWelcome(true);
    } catch {
      /* storage blocked: skip the welcome rather than nag on every load */
    }
  }, [seenKey]);
  const dismissWelcome = (tour: boolean) => {
    setWelcome(false);
    try {
      if (seenKey) localStorage.setItem(seenKey, "1");
    } catch {
      /* ignore */
    }
    if (tour) setTourAt(0);
  };
  const onTourStep = (s: TourStep) => {
    if (s.route) navigate(s.route);
    setSettingsTab(s.settings);
    setShowSettings(!!s.settings);
  };
  const closeTour = () => {
    setTourAt(null);
    setShowSettings(false);
  };
  const openSettings = () => {
    setSettingsTab(undefined);
    setShowSettings(true);
  };
  const tourLayer = (
    <>
      {welcome && (
        <WelcomeChoice
          title={demo ? "Welcome to the Beacon demo" : `Welcome to Beacon${user ? `, ${user.username}` : ""}`}
          body={
            demo
              ? "This is a fictional support team's board with sample data. Take a two-minute guided tour of setup and every module, or explore on your own."
              : "Take a quick guided tour of setup and every module, or explore on your own."
          }
          onTour={() => dismissWelcome(true)}
          onExplore={() => dismissWelcome(false)}
        />
      )}
      {tourAt != null && <Tour at={tourAt} onAt={setTourAt} onStep={onTourStep} onClose={closeTour} />}
    </>
  );

  const logout = () => {
    api.logout();
    setUser(null);
  };

  // Admins can preview the standard (non-admin) experience without logging out. Purely a UI
  // preview — the server still enforces admin on the actual endpoints.
  const [asUser, setAsUser] = useState(false);
  const effectiveAdmin = (user?.isAdmin ?? false) && !asUser;

  const doRefresh = async () => {
    setFinishedJob(null);
    if (demo) {
      simulateRefresh(snapshot?.ticketCount ?? 0, snapshot?.generatedAt ?? null, (job) => {
        setDemoJob(job);
        if (job.state !== "running") setFinishedJob(job);
      });
      return;
    }
    try {
      await api.startRefresh(); // useRefreshJob picks it up and shows progress
    } catch (e) {
      setFinishedJob({ state: "error", error: e instanceof Error ? e.message : String(e) });
    }
  };

  // ---- gates ----
  if (!exportMode && DEMO_SETTING === "only") {
    return <Login onLoggedIn={setUser} demo="only" />;
  }
  if (!exportMode && !authChecked) {
    return <Centered>Loading…</Centered>;
  }
  if (!exportMode && !user) {
    return <Login onLoggedIn={setUser} demo={DEMO_SETTING} />;
  }
  if (app.loading) {
    return <Centered>Loading…</Centered>;
  }
  if (app.error && !snapshot) {
    return (
      <EmptyState title="Couldn't reach the backend">
        <p>{app.error}</p>
        <p className="mt-2">Make sure the Beacon service is running, then reload.</p>
      </EmptyState>
    );
  }
  if (!settings) {
    return <Centered>No settings loaded.</Centered>;
  }
  if (app.needsRefresh || !snapshot) {
    return (
      <>
        <Header
          dark={dark}
          toggleDark={toggleDark}
          onSettings={openSettings}
          exportMode={exportMode}
          user={user}
          effectiveAdmin={effectiveAdmin}
          asUser={asUser}
          onToggleAsUser={() => setAsUser((v) => !v)}
          onLogout={logout}
          onRefresh={doRefresh}
          refreshJob={refreshJob}
          filters={fapi.filters}
          ai={null}
          stale={health.stale}
        demo={demo}
        onHelp={setTourAt}
        />
        <HealthBanner health={health} isAdmin={effectiveAdmin} onSettings={openSettings} />
        <EmptyState
          title="No data yet"
          action={
            <Button variant="primary" onClick={doRefresh} disabled={refreshing}>
              {refreshing ? refreshLabel(refreshJob) : "Refresh from ADO"}
            </Button>
          }
        >
          Set the organization, project, and area path in Settings, then pull your board from Azure DevOps.
        </EmptyState>
        {showSettings && (
          <SettingsPanel
            settings={settings}
            snapshot={snapshot}
            onClose={() => setShowSettings(false)}
            onSaved={(s) => { app.setSettings(s); reloadStatus(); }}
            onRefreshed={() => { app.reloadSnapshot(); reloadStatus(); }}
            isAdmin={effectiveAdmin}
            currentUser={user?.username ?? ""}
          demo={demo}
          tab={settingsTab}
          />
        )}
        {finishedJob && <RefreshToast job={finishedJob} onClose={closeToast} />}
        {tourLayer}
      </>
    );
  }

  return (
    <div className="h-screen flex flex-col beacon-palette overflow-hidden">
      <Header
        dark={dark}
        toggleDark={toggleDark}
        onSettings={openSettings}
        exportMode={exportMode}
        user={user}
        effectiveAdmin={effectiveAdmin}
        asUser={asUser}
        onToggleAsUser={() => setAsUser((v) => !v)}
        onLogout={logout}
        onRefresh={doRefresh}
        refreshJob={refreshJob}
        filters={fapi.filters}
        ai={aiState?.result ?? null}
        generatedAt={snapshot.generatedAt}
        stale={health.stale}
        demo={demo}
        onHelp={setTourAt}
      />
      {!exportMode && <HealthBanner health={health} isAdmin={effectiveAdmin} onSettings={openSettings} />}

      <div className="flex flex-1 min-h-0">
        <SideNav
          route={route}
          onNavigate={navigate}
          project={snapshot.project}
          ticketCount={snapshot.ticketCount}
          pulledAt={new Date(snapshot.generatedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
        />

        <main className="flex-1 min-w-0 overflow-y-auto">

          {/* ── Summary route ── */}
          {route === "summary" && (
            <div className="flex flex-col">
              <FilterBar fapi={fapi} settings={settings} showing={productFiltered.length} total={snapshot.tickets.length} />
              <div className="px-4 py-5 flex flex-col gap-5">
              <div data-tour="stats" className={health.stale ? "opacity-75" : ""} title={health.stale ? "May be out of date" : undefined}>
                <StatTiles summary={summary} />
              </div>
              {settings.products && settings.products.length > 0 && (
                <Card title="By product" tour="products">
                  <ProductStats
                    tickets={filtered}
                    products={settings.products}
                    settings={settings}
                    filters={fapi.filters}
                    selectedProducts={fapi.filters.products}
                    onToggleProduct={(name) => {
                      const cur = fapi.filters.products;
                      const alreadyExclusive = cur.length === 1 && cur[0] === name;
                      fapi.set("products", alreadyExclusive ? [] : [name]);
                    }}
                  />
                </Card>
              )}
              <Card title="Created vs closed" tour="trend" right={<WiqlPopover filters={fapi.filters} settings={settings} />}>
                <TrendChart points={trendPoints} grain={grain} />
              </Card>
              <div className="grid lg:grid-cols-2 gap-5">
                <Card title="By member" tour="members" right={<WiqlPopover filters={fapi.filters} settings={settings} />}>
                  <MemberTable rows={members} role={fapi.filters.role} tickets={productFiltered} settings={settings} />
                </Card>
                <Card title="By feature area" tour="features">
                  <FeatureBars rows={features} tickets={productFiltered} settings={settings} />
                </Card>
              </div>
              <footer className="text-center text-xs text-[var(--muted)] py-2">
                Beacon · {demo ? "interactive demo with sample data" : exportMode ? "exported report" : "live dashboard"}
                {bootData()?.exportedAt ? ` · exported ${new Date(bootData()!.exportedAt!).toLocaleString("en-US")}` : ""}
              </footer>
              </div>
            </div>
          )}

          {/* ── Detail route (own independent filters) ── */}
          {route === "detail" && (
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] shrink-0">
                <span className="text-sm font-semibold text-[var(--muted)] uppercase tracking-wide">Detail</span>
                <WiqlPopover filters={detailFapi.filters} settings={settings} />
              </div>
              <FilterBar
                fapi={detailFapi}
                settings={settings}
                showing={detailFiltered.length}
                total={snapshot.tickets.length}
                sticky={false}
              />
              <div className="flex-1 min-h-0 px-4 py-3 flex flex-col">
                <TicketTable tickets={detailFiltered} settings={settings} fill />
              </div>
            </div>
          )}

          {/* ── AI Impact route ── */}
          {route === "ai" && (
            <div className="flex flex-col">
              <FilterBar fapi={fapi} settings={settings} showing={productFiltered.length} total={snapshot.tickets.length} />
              <div className="px-4 py-5 flex flex-col gap-5">
              <h2 className="text-sm font-semibold text-[var(--muted)] uppercase tracking-wide inline-flex items-center gap-1.5">
                <AutoAwesomeIcon sx={{ fontSize: 15 }} /> AI Impact
                {aiStale && <span className="w-1.5 h-1.5 rounded-full bg-[var(--open)]" title="Filters changed since last analysis" />}
              </h2>
              <AiAnalysis
                tickets={productFiltered}
                settings={settings}
                result={aiState?.result ?? null}
                analyzedCount={aiState?.count ?? null}
                stale={aiStale}
                onResult={(result) => setAiState({ result, sig: currentSig, count: filtered.length })}
              />
              </div>
            </div>
          )}

        </main>
      </div>

      {showSettings && (
        <SettingsPanel
          settings={settings}
          snapshot={snapshot}
          onClose={() => setShowSettings(false)}
          onSaved={(s) => { app.setSettings(s); reloadStatus(); }}
          onRefreshed={() => { app.reloadSnapshot(); reloadStatus(); }}
          isAdmin={effectiveAdmin}
          currentUser={user?.username ?? ""}
          demo={demo}
          tab={settingsTab}
        />
      )}
      {finishedJob && <RefreshToast job={finishedJob} onClose={closeToast} />}
      {tourLayer}
    </div>
  );
}

function Header(props: {
  dark: boolean;
  toggleDark: () => void;
  onSettings: () => void;
  exportMode: boolean;
  user: import("./lib/api").AuthUser | null;
  effectiveAdmin: boolean;
  asUser: boolean;
  onToggleAsUser: () => void;
  onLogout: () => void;
  onRefresh: () => void;
  refreshJob: RefreshJob | null;
  filters: import("./types").Filters;
  ai: import("./types").AiResult | null;
  generatedAt?: string;
  stale: boolean;
  demo?: boolean;
  onHelp: (step: number) => void;
}) {
  const running = props.refreshJob?.state === "running";
  return (
    <header className="border-b border-[var(--border)] bg-[var(--surface)] shrink-0">
      <div className="w-full px-4 py-2 flex items-center gap-2 justify-end">
        {props.generatedAt && (
          <span className="mr-auto" data-tour="freshness">
            <FreshnessBadge generatedAt={props.generatedAt} stale={props.stale} />
          </span>
        )}
        {!props.exportMode && running && props.refreshJob?.startedBy && props.refreshJob.startedBy !== props.user?.username && (
          <span className="text-xs text-[var(--muted)] whitespace-nowrap">started by {props.refreshJob.startedBy}</span>
        )}
        {props.demo && (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--primary) 15%, transparent)", color: "var(--primary)" }} title="Fictional sample data. Nothing here is real.">
            Demo · sample data
          </span>
        )}
        {(!props.exportMode || props.demo) && (
          <Button
            data-tour="refresh"
            onClick={props.onRefresh}
            disabled={running}
            title="Re-pull the latest tickets from Azure DevOps and rebuild the snapshot"
          >
            <RefreshIcon fontSize="small" className={running ? "animate-spin" : ""} />
            <span className="tabular-nums whitespace-nowrap">{refreshLabel(props.refreshJob)}</span>
          </Button>
        )}
        {!props.exportMode && (
          <span data-tour="export">
            <ExportButton filters={props.filters} ai={props.ai} />
          </span>
        )}
        {!props.exportMode && props.user && (
          <>
            <span className="text-xs text-[var(--muted)] whitespace-nowrap ml-1">
              {props.user.username}{props.effectiveAdmin ? " · admin" : ""}
            </span>
            {props.user.isAdmin && (
              <Button
                variant="ghost"
                onClick={props.onToggleAsUser}
                title={props.asUser ? "Back to admin view" : "Preview the standard (non-admin) view"}
              >
                {props.asUser ? <AdminIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                {props.asUser ? "Admin view" : "View as user"}
              </Button>
            )}
            <Button variant="ghost" onClick={props.onLogout} title="Sign out">
              <LogoutIcon fontSize="small" />
            </Button>
          </>
        )}
        {props.demo && (
          <Button variant="ghost" onClick={exitDemo} title="Leave the demo">
            <LogoutIcon fontSize="small" /> Exit demo
          </Button>
        )}
        <Button variant="ghost" onClick={props.toggleDark} title="Toggle theme">
          {props.dark ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
        </Button>
        {(!props.exportMode || props.demo) && <HelpMenu onStart={props.onHelp} />}
        {(!props.exportMode || props.demo) && (
          <Button variant="ghost" onClick={props.onSettings} title="Settings">
            <SettingsIcon fontSize="small" /> Settings
          </Button>
        )}
      </div>
      <RefreshBar job={props.refreshJob} />
    </header>
  );
}

function Centered(props: { children: React.ReactNode }) {
  return <div className="min-h-full flex items-center justify-center text-[var(--muted)]">{props.children}</div>;
}
