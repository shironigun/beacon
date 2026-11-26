// Guided tour + Help. One list of steps powers the full walkthrough, the per-module "How to use"
// entries in the Help menu, and the welcome choice shown in the demo and on a first login.
// Steps point at elements by their data-tour attribute; a missing target just shows the card.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Route } from "../state/useRoute";
import type { TabKey } from "./SettingsPanel";
import { Button } from "./ui";
import HelpIcon from "@mui/icons-material/HelpOutlined";
import CloseIcon from "@mui/icons-material/Close";

export interface TourStep {
  title: string;
  body: string;
  target?: string; // data-tour value to highlight
  route?: Route; // dashboard page to show
  settings?: TabKey; // Settings tab to open (omit to close Settings)
}

export const TOUR_SECTIONS: { id: string; title: string; steps: TourStep[] }[] = [
  {
    id: "setup",
    title: "Set up your board",
    steps: [
      { title: "Connect Azure DevOps", settings: "connection", target: "settings-connection",
        body: "Enter your organization, project and area path, plus a personal access token with Work Items (Read) access. Add the token's expiry date and Beacon warns admins a week before it lapses." },
      { title: "Add your team", settings: "roster", target: "settings-roster",
        body: "People on the roster get their own rows in the stats. Email is the match key, so renamed accounts still line up." },
      { title: "Map work item types and states", settings: "work", target: "settings-work",
        body: "Choose which types count as defects and which as support, and which states mean a ticket is closed." },
      { title: "Group tickets into feature areas", settings: "features", target: "settings-features",
        body: "Tag and title-keyword rules sort each ticket into a feature area. Rules run top to bottom and the first match wins." },
      { title: "Track dependencies (optional)", settings: "products", target: "settings-products",
        body: "List the other products or teams your tickets depend on. Beacon matches them by tag and adds a By product breakdown." },
      { title: "Turn on AI analysis (optional)", settings: "ai", target: "settings-ai",
        body: "Connect Claude with an API key to get written summaries of any filtered set of tickets." },
      { title: "Save your settings", settings: "ai", target: "settings-save",
        body: "Save applies the settings for everyone. The download and upload buttons back up and restore your configuration." },
    ],
  },
  {
    id: "data",
    title: "Refresh and freshness",
    steps: [
      { title: "Pull the latest tickets", route: "summary", target: "refresh",
        body: "Refresh runs in the background with live progress. Everyone sees it, and a summary shows what changed since the last pull. Try it." },
      { title: "Know how fresh the numbers are", route: "summary", target: "freshness",
        body: "This shows when the data was pulled. It turns red when the data is over a day old or the connection to Azure DevOps fails." },
    ],
  },
  {
    id: "summary",
    title: "Summary dashboard",
    steps: [
      { title: "Filter everything at once", route: "summary", target: "filters",
        body: "Pick a timeframe, type, member, state or product. Every number on the page recalculates from the filtered tickets." },
      { title: "Headline numbers", route: "summary", target: "stats",
        body: "Open and closed counts, average and median time to close, the average age of open tickets, and the oldest one still open." },
      { title: "By product", route: "summary", target: "products",
        body: "How much work touches each dependency. Click a product to filter the whole page to it." },
      { title: "Created vs closed", route: "summary", target: "trend",
        body: "Whether the backlog is growing or shrinking over time, week by week or month by month." },
      { title: "By member", route: "summary", target: "members",
        body: "Each person's created, assigned and closed work. Click a member to see their tickets." },
      { title: "By feature area", route: "summary", target: "features",
        body: "Where the work clusters. Click an area to drill into its tickets." },
    ],
  },
  {
    id: "detail",
    title: "Ticket detail",
    steps: [
      { title: "Every ticket, searchable", route: "detail", target: "nav-detail",
        body: "Detail has its own filters, separate from the summary, plus search by ID, title, person or feature area. Each row links to the work item in Azure DevOps." },
    ],
  },
  {
    id: "ai",
    title: "AI Impact",
    steps: [
      { title: "Summaries in plain words", route: "ai", target: "nav-ai",
        body: "Claude reads the tickets in your current filters and writes a headline, themes, risks and wins. It runs only when you click, so browsing never costs anything." },
    ],
  },
  {
    id: "share",
    title: "Share and get help",
    steps: [
      { title: "Share a report", route: "summary", target: "export",
        body: "Download HTML saves one file with your current filters that opens anywhere, even offline. (Not available in the demo.)" },
      { title: "Help is always here", route: "summary", target: "help",
        body: "Reopen this tour, or jump straight to any module, from Help at any time." },
    ],
  },
];

const DIM = "rgba(0, 0, 0, 0.45)";

export const TOUR_STEPS: TourStep[] = TOUR_SECTIONS.flatMap((s) => s.steps);
export const sectionStart = (id: string): number => {
  let i = 0;
  for (const s of TOUR_SECTIONS) {
    if (s.id === id) return i;
    i += s.steps.length;
  }
  return 0;
};
const sectionOf = (i: number) => {
  let start = 0;
  for (const s of TOUR_SECTIONS) {
    if (i < start + s.steps.length) return s;
    start += s.steps.length;
  }
  return TOUR_SECTIONS[0];
};

// Runs the tour from `at`. onStep lets the app show the right page or Settings tab first.
export function Tour(props: { at: number; onAt: (i: number) => void; onStep: (s: TourStep) => void; onClose: () => void }) {
  const step = TOUR_STEPS[props.at];
  const [rect, setRect] = useState<DOMRect | null>(null);
  const onStep = useRef(props.onStep);
  onStep.current = props.onStep;

  useEffect(() => {
    onStep.current(step);
    setRect(null);
    let el: Element | null = null;
    const measure = () => setRect(el ? el.getBoundingClientRect() : null);
    // Give the page or Settings tab a moment to render before finding the target.
    const t1 = setTimeout(() => {
      el = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
      el?.scrollIntoView({ block: "center" });
      measure();
    }, 250);
    const t2 = setTimeout(measure, 700);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && props.at < TOUR_STEPS.length - 1) props.onAt(props.at + 1);
      if (e.key === "ArrowLeft" && props.at > 0) props.onAt(props.at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);

  const last = props.at === TOUR_STEPS.length - 1;
  const pad = 6;
  return (
    <>
      {rect ? (
        <>
          {/* Four panels dim everything except the target (huge box-shadows don't render everywhere). */}
          {[
            { top: 0, left: 0, right: 0, height: Math.max(0, rect.top - pad) },
            { top: rect.bottom + pad, left: 0, right: 0, bottom: 0 },
            { top: rect.top - pad, left: 0, width: Math.max(0, rect.left - pad), height: rect.height + pad * 2 },
            { top: rect.top - pad, left: rect.right + pad, right: 0, height: rect.height + pad * 2 },
          ].map((style, i) => (
            <div key={i} className="fixed z-[60] pointer-events-none" style={{ ...style, background: DIM }} />
          ))}
          <div
            className="fixed z-[60] pointer-events-none rounded-lg"
            style={{
              top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2,
              boxShadow: "0 0 0 3px var(--primary)",
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0 z-[60] pointer-events-none" style={{ background: DIM }} />
      )}
      <div
        role="dialog"
        aria-label="Guided tour"
        className="fixed z-[61] bottom-4 left-1/2 -translate-x-1/2 w-[min(30rem,calc(100vw-2rem))] card shadow-2xl p-4 flex flex-col gap-2"
      >
        <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
          <span className="font-medium text-[var(--primary)]">{sectionOf(props.at).title}</span>
          <span>· Step {props.at + 1} of {TOUR_STEPS.length}</span>
          <button className="ml-auto hover:opacity-70" onClick={props.onClose} aria-label="Close tour">
            <CloseIcon sx={{ fontSize: 18 }} />
          </button>
        </div>
        <h3 className="text-base font-semibold text-[var(--fg)]">{step.title}</h3>
        <p className="text-sm text-[var(--fg)] leading-relaxed">{step.body}</p>
        <div className="flex items-center gap-2 mt-1">
          <Button variant="ghost" onClick={props.onClose}>Skip tour</Button>
          <span className="ml-auto" />
          <Button onClick={() => props.onAt(props.at - 1)} disabled={props.at === 0}>Back</Button>
          <Button variant="primary" onClick={() => (last ? props.onClose() : props.onAt(props.at + 1))}>
            {last ? "Finish" : "Next"}
          </Button>
        </div>
      </div>
    </>
  );
}

// "Take the tour / Explore on my own", shown when the demo opens and on a user's first login.
export function WelcomeChoice(props: { title: string; body: string; onTour: () => void; onExplore: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-4">
      <div role="dialog" aria-label={props.title} className="card shadow-2xl p-6 w-full max-w-md flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-[var(--fg)]">{props.title}</h2>
        <p className="text-sm text-[var(--muted)] leading-relaxed">{props.body}</p>
        <div className="flex flex-col sm:flex-row gap-2 mt-2">
          <Button variant="primary" className="justify-center flex-1" onClick={props.onTour}>Take the guided tour</Button>
          <Button className="justify-center flex-1" onClick={props.onExplore}>Explore on my own</Button>
        </div>
        <p className="text-xs text-[var(--muted)]">You can reopen the tour anytime from Help.</p>
      </div>
    </div>
  );
}

// Header Help menu: the full tour, or jump straight to one module.
export function HelpMenu(props: { onStart: (i: number) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const go = (i: number) => {
    setOpen(false);
    props.onStart(i);
  };
  return (
    <div className="relative" ref={ref}>
      <Button variant="ghost" onClick={() => setOpen((o) => !o)} title="How to use Beacon" data-tour="help" aria-expanded={open}>
        <HelpIcon fontSize="small" /> Help
      </Button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 card shadow-xl py-1 w-64 text-sm">
          <button className="w-full text-left px-3 py-2 font-medium hover:bg-[var(--surface-2)]" onClick={() => go(0)}>
            Take the full guided tour
          </button>
          <div className="px-3 pt-2 pb-1 text-[11px] uppercase tracking-wide text-[var(--muted)]">How to use</div>
          {TOUR_SECTIONS.map((s) => (
            <button key={s.id} className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-2)]" onClick={() => go(sectionStart(s.id))}>
              {s.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
