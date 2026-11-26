import type { Route } from "../state/useRoute";
import InsightsIcon from "@mui/icons-material/Insights";
import BarChartIcon from "@mui/icons-material/BarChart";
import TableRowsIcon from "@mui/icons-material/TableRows";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";

const SECTIONS: { id: Route; label: string; Icon: React.ElementType }[] = [
  { id: "summary",  label: "Summary",   Icon: BarChartIcon },
  { id: "detail",   label: "Detail",    Icon: TableRowsIcon },
  { id: "ai",       label: "AI Impact", Icon: AutoAwesomeIcon },
];

export function SideNav(props: {
  route: Route;
  onNavigate: (r: Route) => void;
  project?: string;
  ticketCount?: number;
  pulledAt?: string;
}) {
  const { route, onNavigate } = props;

  return (
    <aside className="w-48 shrink-0 flex flex-col border-r border-[var(--border)] bg-[var(--surface)] overflow-y-auto">
      {/* Brand */}
      <div className="px-4 pt-4 pb-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2">
          <InsightsIcon style={{ color: "var(--primary)", fontSize: 20 }} />
          <span className="text-sm font-bold text-[var(--fg)]">Beacon</span>
        </div>
        {props.project && (
          <div className="mt-2 flex flex-col gap-0.5">
            <span className="text-xs font-medium text-[var(--fg)] truncate" title={props.project}>{props.project}</span>
            {props.ticketCount !== undefined && (
              <span className="text-[11px] text-[var(--muted)]">{props.ticketCount.toLocaleString()} tickets</span>
            )}
            {props.pulledAt && (
              <span className="text-[11px] text-[var(--muted)] truncate" title={props.pulledAt}>
                {props.pulledAt}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-1 p-2 flex-1">
        {SECTIONS.map(({ id, label, Icon }) => {
          const isActive = route === id;
          return (
            <button
              key={id}
              data-tour={`nav-${id}`}
              onClick={() => onNavigate(id)}
              className={`flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors text-left w-full ${
                isActive
                  ? "bg-[var(--primary)]/10 text-[var(--primary)] font-medium"
                  : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
              }`}
            >
              <Icon sx={{ fontSize: 17 }} />
              {label}
              {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--primary)]" />}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
