import { ListChecks } from "lucide-react";
import { differenceLabel } from "@/components/calculator/difference";
import { PriceWithDiff } from "@/components/ui/number-flow-trading";
import type { Totals } from "@/lib/calculations";
import { formatEUR } from "@/lib/formatting";
import type { CalculationInput, MaybeCents, Settings } from "@/types/reconciliation";

/** ARKA with DIFERENCA beside it, then what they are made of. */
export function Summary({
  input,
  totals,
  labels,
}: {
  input: CalculationInput;
  totals: Totals;
  labels: Settings["sectionLabels"];
}) {
  const groups: [string, MaybeCents][][] = [
    [
      [labels.cash1, totals.cash1.totalCents],
      [labels.cash2, totals.cash2.totalCents],
    ],
    [["Totali i pagesave", totals.paymentsCents]],
    [
      ["FATURA", totals.faturaCents],
      ["KTHIMET", totals.kthimetCents],
      ["PA FATUR", totals.paFaturCents],
    ],
    [
      ["ARKA", totals.arkaCents],
      ["SISTEMI", input.sistemiCents],
    ],
  ];
  const label = differenceLabel(totals.differenceCents);
  return (
    <section aria-labelledby="summary-title" className="overflow-hidden rounded-lg border bg-card">
      <div className="bg-ink px-5 py-4 text-ink-foreground">
        <h2 id="summary-title" className="mb-4 flex items-center gap-2.5 text-base font-semibold">
          <ListChecks className="size-6 shrink-0 text-primary" aria-hidden /> Përmbledhje
        </h2>
        <p className="text-sm text-ink-muted">ARKA dhe DIFERENCA</p>
        <PriceWithDiff value={totals.arkaCents} diff={totals.differenceCents} />
        {label && <p className="mt-2 text-sm text-ink-muted">{label}</p>}
      </div>
      <dl className="divide-y px-5 text-sm tabular-nums">
        {groups.map((rows, g) => (
          <div key={g} className="space-y-2.5 py-3.5">
            {rows.map(([label, cents], i) => (
              <div key={i} className="flex justify-between gap-3">
                <dt className="min-w-0 truncate text-muted-foreground">{label}</dt>
                <dd className="font-medium">{formatEUR(cents)}</dd>
              </div>
            ))}
          </div>
        ))}
      </dl>
    </section>
  );
}
