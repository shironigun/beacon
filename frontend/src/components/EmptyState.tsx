import type { ReactNode } from "react";
import SatelliteAltIcon from "@mui/icons-material/SatelliteAlt";

export function EmptyState(props: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card p-10 flex flex-col items-center justify-center text-center gap-3 max-w-lg mx-auto mt-16">
      <SatelliteAltIcon sx={{ fontSize: 44 }} className="text-[var(--muted)]" />
      <h2 className="text-lg font-semibold text-[var(--fg)]">{props.title}</h2>
      {props.children && <div className="text-sm text-[var(--muted)]">{props.children}</div>}
      {props.action}
    </div>
  );
}
