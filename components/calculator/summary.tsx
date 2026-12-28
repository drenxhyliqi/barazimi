import { ListChecks } from "lucide-react";
import { differenceLabel, differenceSurface, differenceTone } from "@/components/calculator/difference";
import { Panel } from "@/components/layout/panel";
import type { Totals } from "@/lib/calculations";
import { formatEUR, formatSignedEUR } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import type { CalculationInput, MaybeCents, Settings } from "@/types/reconciliation";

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
  const diff = totals.differenceCents;
  return (
    <Panel title="Përmbledhje" icon={ListChecks}>
      <dl className="text-sm tabular-nums">
        {groups.map((rows) => (
          <div key={rows[0][0]} className="space-y-2 border-b px-4 py-3">
            {rows.map(([label, cents], i) => (
              <div key={i} className="flex justify-between gap-3">
                <dt className="min-w-0 truncate text-muted-foreground">{label}</dt>
                <dd>{formatEUR(cents)}</dd>
              </div>
            ))}
          </div>
        ))}
        <div className={cn("rounded-b-lg px-4 py-3", differenceSurface(diff))}>
          <div className="flex items-baseline justify-between gap-3 font-semibold">
            <dt>DIFERENCA</dt>
            <dd className={cn("text-base", differenceTone(diff))}>{formatSignedEUR(diff)}</dd>
          </div>
          <p className="mt-0.5 text-xs">{differenceLabel(diff)}</p>
        </div>
      </dl>
    </Panel>
  );
}
