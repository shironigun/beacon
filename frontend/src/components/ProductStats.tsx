// Per-product open/closed breakdown. Rows are always computed from the full (pre-product-filter)
// ticket set so the comparison stays meaningful when one product is selected. Click a row to
// toggle that product in the global product filter; click the tickets icon to drill in.

import { useMemo, useState } from "react";
import type { Filters, Product, Settings, Ticket } from "../types";
import { byProduct, productTickets } from "../lib/metrics";
import { fmtInt } from "../lib/format";
import { TicketsModal } from "./TicketsModal";
import { WiqlPopover } from "./WiqlPopover";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

export function ProductStats(props: {
  tickets: Ticket[];
  products: Product[];
  settings: Settings;
  filters: Filters;
  selectedProducts: string[];
  onToggleProduct: (name: string) => void;
}) {
  const { tickets, products, settings, filters, selectedProducts, onToggleProduct } = props;
  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const rows = useMemo(() => byProduct(tickets, products), [tickets, products]);
  const max = Math.max(...rows.map((r) => r.total), 1);

  const hasSelection = selectedProducts.length > 0 && selectedProducts.length < products.length;

  if (rows.length === 0) {
    return (
      <div className="text-sm text-[var(--muted)] py-4 text-center">
        No products configured. Add them in Settings → Products.
      </div>
    );
  }

  const modalTickets = modalProduct ? productTickets(tickets, modalProduct) : [];

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((r) => {
        const product = products.find((p) => p.name === r.name)!;
        const isSelected = selectedProducts.includes(r.name);
        const isDimmed = hasSelection && !isSelected;

        return (
          <div
            key={r.name}
            className={`group flex items-center gap-3 text-sm rounded-md px-1 py-1 transition-all ${
              isDimmed ? "opacity-40" : ""
            } ${isSelected ? "bg-[var(--primary)]/8 ring-1 ring-[var(--primary)]/30" : ""}`}
          >
            {/* Row click = toggle filter */}
            <button
              onClick={() => onToggleProduct(r.name)}
              className="flex items-center gap-3 flex-1 text-left min-w-0"
              title={isSelected ? `Remove ${r.name} filter` : `Filter by ${r.name}`}
            >
              <span
                className={`w-28 shrink-0 truncate font-medium ${
                  isSelected ? "text-[var(--primary)]" : "text-[var(--fg)]"
                }`}
              >
                {r.name}
              </span>
              <div className="flex-1 h-5 rounded bg-[var(--surface-2)] overflow-hidden flex">
                <div
                  className="h-full transition-all"
                  style={{ width: `${(r.open / max) * 100}%`, background: "var(--open)" }}
                  title={`${r.open} open`}
                />
                <div
                  className="h-full transition-all"
                  style={{ width: `${(r.closed / max) * 100}%`, background: "var(--closed)" }}
                  title={`${r.closed} closed`}
                />
              </div>
              <span className="w-24 shrink-0 text-right tabular-nums text-[var(--muted)]">
                {fmtInt(r.total)}
                <span className="text-xs"> ({fmtInt(r.open)}/{fmtInt(r.closed)})</span>
              </span>
            </button>

            {/* WIQL query for this product — appears on row hover */}
            <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <WiqlPopover
                filters={filters}
                settings={settings}
                productTags={product.tags}
                label={`Query · ${r.name}`}
              />
            </div>

            {/* Inspect icon — opens ticket modal */}
            <button
              onClick={() => setModalProduct(product)}
              disabled={r.total === 0}
              className="shrink-0 text-[var(--muted)] hover:text-[var(--primary)] disabled:opacity-30 disabled:cursor-default"
              title={r.total ? `Inspect ${r.total} ${r.name} tickets` : "No tickets"}
            >
              <OpenInNewIcon sx={{ fontSize: 15 }} />
            </button>
          </div>
        );
      })}

      <div className="flex items-center gap-4 text-xs text-[var(--muted)] mt-1 px-1">
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded-sm" style={{ background: "var(--open)" }} /> Open
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded-sm" style={{ background: "var(--closed)" }} /> Closed
        </span>
        <span className="ml-auto">
          {hasSelection ? "Filtering by selected · click to toggle" : "Click to filter all metrics by product"}
        </span>
      </div>

      {modalProduct && (
        <TicketsModal
          title={modalProduct.name}
          subtitle="Tickets tagged for this product"
          tickets={modalTickets}
          settings={settings}
          onClose={() => setModalProduct(null)}
        />
      )}
    </div>
  );
}
