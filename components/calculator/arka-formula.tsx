import type { Totals } from "@/lib/calculations";
import { formatEUR } from "@/lib/formatting";
import type { MaybeCents, Settings } from "@/types/reconciliation";

/** Shows how ARKA was reached, so any wrong entry is easy to spot. */
export function ArkaFormula({
  totals,
  labels,
}: {
  totals: Totals;
  labels: Settings["sectionLabels"];
}) {
  const parts: [sign: string, label: string, cents: MaybeCents][] = [
    ["", labels.cash2, totals.cash2.totalCents],
    ["+", "PAGESAT", totals.paymentsCents],
    ["+", "FATURA", totals.faturaCents],
    ["+", "KTHIMET", totals.kthimetCents],
    ["−", "PA FATUR", totals.paFaturCents],
    ["−", labels.cash1, totals.cash1.totalCents],
  ];
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-2 border-b px-4 py-3 text-sm tabular-nums sm:grid-cols-3 lg:grid-cols-6">
      {parts.map(([sign, label, cents], i) => (
        <div key={i} className="flex justify-between gap-2 sm:block">
          <dt className="truncate text-xs text-muted-foreground">
            {sign && <span className="mr-1 text-sm font-semibold text-primary">{sign}</span>}
            {label}
          </dt>
          <dd className="font-medium">{formatEUR(cents)}</dd>
        </div>
      ))}
    </dl>
  );
}
