import type { ReactNode } from "react";
import { BucketChart, RankedBars, percent, Ring, SharesChart } from "@/components/statistics/charts";
import { changePercent, type Statistics } from "@/components/statistics/statistics-view";
import { formatDate, formatEUR, formatSignedEUR, todayISO } from "@/lib/formatting";
import type { Period } from "@/lib/statistics";

function Block({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`break-inside-avoid ${className}`}>
      <h2 className="mb-2 border-b border-black pb-1 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** A4, on paper only. The charts have fixed sizes that fit the page. */
export function PrintReport({ stats, period }: { stats: Statistics; period: Period }) {
  const { summary } = stats;
  const figures = [
    ["ARKA gjithsej", formatEUR(summary.arkaCents)],
    ["SISTEMI", formatEUR(summary.sistemiCents)],
    ["DIFERENCA", formatSignedEUR(summary.differenceCents)],
    ["Barazime", summary.count],
  ];
  return (
    <div className="print-report hidden text-xs print:block" aria-hidden>
      <header className="mb-4 flex items-end justify-between">
        <div>
          <p className="text-sm">VPD Center</p>
          <h1 className="text-xl font-semibold">Statistikat: {stats.label}</h1>
          {stats.employee && <p className="mt-0.5 text-sm">Arkatari: {stats.employee}</p>}
        </div>
        <p>Printuar më {formatDate(todayISO())}</p>
      </header>

      <dl className="mb-2 grid grid-cols-4 gap-3">
        {figures.map(([label, value]) => (
          <div key={label} className="rounded border p-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-base font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mb-4">
        {stats.change !== null && <>ARKA {changePercent(stats.change)} {stats.changeText}. </>}
        Diferencat: {formatSignedEUR(summary.overCents)} mbi, {formatEUR(summary.underCents)} nën.
      </p>

      <div className="space-y-5">
        <Block title={stats.trendTitle}>
          <BucketChart data={stats.columns} value="arkaCents" highlight={stats.highlight} size={{ width: 680, height: 170 }} />
        </Block>
        <Block title="DIFERENCA (blu: mbi sistemin, kuq: nën sistemin)">
          <BucketChart data={stats.columns} value="differenceCents" size={{ width: 680, height: 140 }} />
        </Block>
        <div className="grid grid-cols-2 gap-6">
          <Block title="Nga vjen ARKA"><SharesChart shares={stats.shares} size={{ width: 120, height: 120 }} /></Block>
          <Block title="Saktësia">
            <div className="flex items-center gap-5">
              <Ring part={summary.withinTolerance} whole={summary.count} className="size-28 shrink-0 text-xs" />
              <p>{summary.withinTolerance} nga {summary.count} me diferencë deri në €2.00</p>
            </div>
          </Block>
          <Block title="Sipas arkave"><RankedBars groups={stats.registers} /></Block>
          {stats.employee === null && <Block title="Sipas arkatarëve"><RankedBars groups={stats.employees} /></Block>}
        </div>
        <Block title="Pagesat dhe faturat">
          <dl className="grid grid-cols-4 gap-3 tabular-nums">
            {stats.details.map(([label, cents]) => (
              <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-medium">{formatEUR(cents)}</dd></div>
            ))}
          </dl>
        </Block>
        {stats.employee === null && (
          <section>
            <h2 className="mb-1 text-sm font-semibold">Përmbledhje për çdo arkatar</h2>
            <table className="w-full tabular-nums">
              <thead>
                <tr className="border-b border-black text-right [&>th]:py-1 [&>th]:font-medium">
                  <th className="text-left!">Arkatari</th>
                  <th>Barazime</th><th>ARKA</th><th>DIFERENCA</th><th>Mbi</th><th>Nën</th><th>Saktësia</th>
                </tr>
              </thead>
              <tbody>
                {stats.employeeSummaries.map((row) => (
                  <tr key={row.name} className="break-inside-avoid border-b text-right [&>td]:py-1">
                    <td className="text-left">{row.name}</td>
                    <td>{row.count}</td>
                    <td>{formatEUR(row.arkaCents)}</td>
                    <td>{formatSignedEUR(row.differenceCents)}</td>
                    <td>{formatSignedEUR(row.overCents)}</td>
                    <td>{formatEUR(row.underCents)}</td>
                    <td>{row.count ? percent(row.withinTolerance, row.count) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
        <section>
          <h2 className="mb-1 text-sm font-semibold">Të gjitha shifrat</h2>
          <table className="w-full tabular-nums">
            <thead>
              <tr className="border-b border-black text-right [&>th]:py-1 [&>th]:font-medium">
                <th className="text-left">{period === "year" ? "Muaji" : "Data"}</th>
                <th>Barazime</th><th>ARKA</th><th>SISTEMI</th><th>DIFERENCA</th>
              </tr>
            </thead>
            <tbody>
              {stats.columns.filter((c) => c.count > 0).map((row) => (
                <tr key={row.date} className="break-inside-avoid border-b text-right [&>td]:py-1">
                  <td className="text-left">{row.title}</td>
                  <td>{row.count}</td>
                  <td>{formatEUR(row.arkaCents)}</td>
                  <td>{formatEUR(row.sistemiCents)}</td>
                  <td>{formatSignedEUR(row.differenceCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
