"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
  ArrowDownRight, ArrowUpRight, ChartColumn, ChartPie, ChevronLeft, ChevronRight,
  CircleCheck, Printer, Receipt, Scale, Store, Table2, Users,
} from "lucide-react";
import { TOLERANCE_CENTS } from "@/components/calculator/difference";
import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/layout/panel";
import { BucketChart, RankedBars, percent, Ring, SharesChart } from "@/components/statistics/charts";
import { PrintReport } from "@/components/statistics/print-report";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, formatEUR, formatSignedEUR, todayISO } from "@/lib/formatting";
import {
  RECENT_DAYS, arkaShares, best, buckets, byEmployee, employeeNames, employeeSummaries, groupTotals, inPeriod, periodKey, periodLabel,
  previousArka, shiftDate, summarize, type Bucket, type Group, type Period,
} from "@/lib/statistics";
import { DEFAULT_SETTINGS, readRecords, readSettings, subscribe, type RecordsState } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { ReconciliationRecord, Settings } from "@/types/reconciliation";

const EMPTY: RecordsState = { records: [], unreadable: 0 };

/** Cannot be a name: names are trimmed. */
const ALL = " ";

const PERIODS: { value: Period; label: string; previous: string }[] = [
  { value: "day", label: "Dita", previous: "ditën e kaluar" },
  { value: "month", label: "Muaji", previous: "muajin e kaluar" },
  { value: "year", label: "Viti", previous: "vitin e kaluar" },
];

/** Everything the page and the printed report show, for everyone or one cashier. */
export function statistics(
  allRecords: ReconciliationRecord[],
  settings: Settings,
  period: Period,
  date: string,
  today: string,
  employee: string | null,
) {
  const records = employee === null ? allRecords : byEmployee(allRecords, employee);
  const current = inPeriod(records, period, date);
  const summary = summarize(current);
  const columns = buckets(records, period, date);
  const top = best(columns);
  const before = previousArka(records, period, date, today);
  const change = before && before.arkaCents > 0 ? (summary.arkaCents - before.arkaCents) / before.arkaCents : null;
  const previous = PERIODS.find((p) => p.value === period)!.previous;
  return {
    label: periodLabel(period, date),
    employee,
    summary,
    columns,
    top,
    highlight: period === "day" ? date : top?.date,
    trendTitle: period === "day" ? `ARKA, ${RECENT_DAYS} ditët e fundit` : period === "month" ? "ARKA sipas ditëve" : "ARKA sipas muajve",
    change,
    changeText: before?.partial ? `krahasuar me ${previous} deri në të njëjtën datë` : `krahasuar me ${previous}`,
    shares: arkaShares(current, allRecords, settings.paymentMethods),
    registers: groupTotals(current, "register"),
    employees: employee === null ? groupTotals(current, "employee") : [],
    employeeSummaries: employee === null ? employeeSummaries(current, settings.employees) : [],
    details: [
      ["Pagesat me bankë", summary.paymentsCents],
      ["FATURA", summary.faturaCents],
      ["KTHIMET", summary.kthimetCents],
      ["PA FATUR", summary.paFaturCents],
    ] as const,
  };
}
export type Statistics = ReturnType<typeof statistics>;

export const changePercent = (change: number) => `${change > 0 ? "+" : ""}${(change * 100).toFixed(1)}%`;

function Tile({ label, value, children, className }: {
  label: string;
  value: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 rounded-lg border bg-card p-4 sm:p-5", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-lg font-semibold tracking-tight min-[380px]:text-xl lg:text-2xl">{value}</p>
      {children && <div className="mt-1.5 text-xs text-muted-foreground">{children}</div>}
    </div>
  );
}

function BucketTable({ rows, onOpen }: { rows: Bucket[]; onOpen: (bucket: Bucket) => void }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm whitespace-nowrap tabular-nums">
        <thead>
          <tr className="border-b text-xs text-muted-foreground [&>th]:px-1 sm:[&>th]:px-2 [&>th]:pb-2.5 [&>th]:font-normal">
            <th scope="col" className="text-left">Data</th>
            <th scope="col" className="text-right max-sm:hidden">Barazime</th>
            <th scope="col" className="text-right">ARKA</th>
            <th scope="col" className="text-right max-sm:hidden">SISTEMI</th>
            <th scope="col" className="text-right">DIFERENCA</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.date} className="border-b last:border-0 [&>td]:px-1 sm:[&>td]:px-2 [&>td]:py-1 [&>td]:text-right">
              <th scope="row" className="px-2 py-1 text-left font-medium whitespace-normal">
                <button
                  type="button"
                  className="min-h-9 rounded text-left underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  onClick={() => onOpen(row)}
                >
                  {row.period === "day" ? (
                    <>
                      <span className="sm:hidden">{formatDate(row.date)}</span>
                      <span className="max-sm:hidden">{row.title}</span>
                    </>
                  ) : row.title}
                </button>
              </th>
              <td className="max-sm:hidden">{row.count}</td>
              <td>{formatEUR(row.arkaCents)}</td>
              <td className="max-sm:hidden">{formatEUR(row.sistemiCents)}</td>
              <td>{formatSignedEUR(row.differenceCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One row per cashier; the name opens their own statistics. */
function EmployeeTable({ rows, onOpen }: { rows: Group[]; onOpen: (name: string) => void }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm whitespace-nowrap tabular-nums">
        <thead>
          <tr className="border-b text-xs text-muted-foreground [&>th]:px-1 sm:[&>th]:px-2 [&>th]:pb-2.5 [&>th]:text-right [&>th]:font-normal">
            <th scope="col" className="text-left!">Arkatari</th>
            <th scope="col" className="max-lg:hidden">Barazime</th>
            <th scope="col">ARKA</th>
            <th scope="col" className="max-lg:hidden">Mesatarja</th>
            <th scope="col">DIFERENCA</th>
            <th scope="col" className="max-lg:hidden">Mbi</th>
            <th scope="col" className="max-lg:hidden">Nën</th>
            <th scope="col" className="max-sm:hidden">Saktësia</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b last:border-0 [&>td]:px-1 sm:[&>td]:px-2 [&>td]:py-1 [&>td]:text-right">
              <th scope="row" className="px-1 py-1 text-left font-medium whitespace-normal sm:px-2">
                <button
                  type="button"
                  className="min-h-9 rounded text-left underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  onClick={() => onOpen(row.name)}
                >
                  {row.name}
                </button>
              </th>
              <td className="max-lg:hidden">{row.count}</td>
              <td>{formatEUR(row.arkaCents)}</td>
              <td className="max-lg:hidden">{row.count ? formatEUR(Math.round(row.arkaCents / row.count)) : "–"}</td>
              <td>{formatSignedEUR(row.differenceCents)}</td>
              <td className="max-lg:hidden">{formatSignedEUR(row.overCents)}</td>
              <td className="max-lg:hidden">{formatEUR(row.underCents)}</td>
              <td className="max-sm:hidden">{row.count ? percent(row.withinTolerance, row.count) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Legend = ({ color, children }: { color: string; children: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5">
    <span className={cn("size-2.5 rounded-[3px]", color)} aria-hidden /> {children}
  </span>
);

export function StatisticsView() {
  const { records } = useSyncExternalStore(subscribe, readRecords, () => EMPTY);
  const settings = useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
  const today = todayISO();
  const [period, setPeriod] = useState<Period>("month");
  const [date, setDate] = useState(today);
  const [chosen, setChosen] = useState<string | null>(null);
  const names = employeeNames(records, settings.employees);
  // Back to everyone if that name no longer exists.
  const employee = chosen !== null && names.includes(chosen) ? chosen : null;

  const stats = statistics(records, settings, period, date, today, employee);
  const { summary, columns } = stats;
  const isCurrent = periodKey(period, date) === periodKey(period, today);
  const used = columns.filter((column) => column.count > 0);
  function print() {
    // Browsers suggest the page title as the PDF file name.
    const title = document.title;
    document.title = `VPD Center - Statistikat - ${[employee, periodKey(period, date)].filter(Boolean).join(" - ")}`;
    window.addEventListener("afterprint", () => (document.title = title), { once: true });
    window.print();
  }
  const open = (bucket: Bucket) => {
    setPeriod(bucket.period);
    setDate(bucket.date);
  };

  return (
    <>
      <div className="mx-auto max-w-[78rem] px-4 py-6 sm:px-8 sm:py-8 print:hidden">
        <PageHeader title="Statistikat" description={employee ? `${employee} · ${stats.label}` : stats.label}>
          <Button variant="outline" onClick={print} disabled={summary.count === 0}>
            <Printer aria-hidden /> Printo
          </Button>
        </PageHeader>

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Tabs value={period} onValueChange={(value) => setPeriod(value as Period)} className="max-sm:w-full">
            <TabsList className="w-full group-data-horizontal/tabs:h-11 sm:w-64" aria-label="Periudha">
              {PERIODS.map(({ value, label }) => (
                <TabsTrigger key={value} value={value}>{label}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-1 max-sm:w-full">
            <Button variant="ghost" size="icon" aria-label="Periudha e mëparshme" onClick={() => setDate(shiftDate(period, date, -1))}>
              <ChevronLeft aria-hidden />
            </Button>
            {period === "day" ? (
              <Input
                type="date"
                aria-label="Data"
                className="max-sm:flex-1 sm:w-40"
                value={date}
                max={today}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
            ) : (
              <span className="text-center text-sm font-medium max-sm:flex-1 sm:w-40" aria-live="polite">{stats.label}</span>
            )}
            <Button variant="ghost" size="icon" aria-label="Periudha tjetër" disabled={isCurrent} onClick={() => {
              const next = shiftDate(period, date, 1);
              setDate(next > today ? today : next);
            }}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
          {names.length > 0 && (
            <Select value={employee ?? ALL} onValueChange={(value) => setChosen(value === ALL ? null : value)}>
              <SelectTrigger aria-label="Arkatari" className="w-full sm:w-56">
                <SelectValue>{(value: string) => (value === ALL ? "Të gjithë arkatarët" : value)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Të gjithë arkatarët</SelectItem>
                {names.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {!isCurrent && <Button variant="outline" onClick={() => setDate(today)}>Kthehu te sot</Button>}
        </div>

        {summary.count === 0 ? (
          <p className="rounded-lg border bg-card px-4 py-20 text-center text-sm text-muted-foreground">
            {records.length === 0
              ? "Ende nuk ka asgjë të ruajtur. Statistikat shfaqen pasi të ruash barazimin e parë."
              : `Nuk ka barazime për këtë periudhë: ${employee ? `${employee}, ` : ""}${stats.label}.`}
          </p>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <Tile label="ARKA gjithsej" value={formatEUR(summary.arkaCents)} className="max-sm:col-span-2">
                {stats.change === null ? "Pa të dhëna për krahasim" : (
                  <>
                    <span className="mr-1 inline-flex items-center gap-0.5 align-bottom font-medium text-foreground">
                      {stats.change < 0 ? <ArrowDownRight className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
                      {changePercent(stats.change)}
                    </span>
                    {stats.changeText}
                  </>
                )}
              </Tile>
              <Tile label="SISTEMI" value={formatEUR(summary.sistemiCents)}>Sipas sistemit</Tile>
              <Tile label="DIFERENCA" value={formatSignedEUR(summary.differenceCents)}>
                <span className="whitespace-nowrap">{formatSignedEUR(summary.overCents)} mbi,</span>{" "}
                <span className="whitespace-nowrap">{formatEUR(summary.underCents)} nën</span>
              </Tile>
              <Tile label="Barazime" value={summary.count} className="max-sm:col-span-2">
                Mesatarisht {formatEUR(Math.round(summary.arkaCents / summary.count))} secili
              </Tile>
            </div>

            <div className="grid gap-6 xl:grid-cols-3">
              <div className="min-w-0 xl:col-span-2">
                <Panel title={stats.trendTitle} icon={ChartColumn}>
                  <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {period === "day" ? <Legend color="bg-chart-1">Dita e zgjedhur</Legend> : stats.top && (
                      <Legend color="bg-chart-1">
                        {period === "month" ? "Dita më e lartë" : "Muaji më i lartë"}: {stats.top.title}, {formatEUR(stats.top.arkaCents)}
                      </Legend>
                    )}
                  </p>
                  <BucketChart data={columns} value="arkaCents" highlight={stats.highlight} onOpen={open} />
                </Panel>
              </div>
              <Panel title="Nga vjen ARKA" icon={ChartPie}><SharesChart shares={stats.shares} /></Panel>
            </div>

            <div className="grid gap-6 xl:grid-cols-3">
              <div className="min-w-0 xl:col-span-2">
                <Panel title="DIFERENCA" icon={Scale}>
                  <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <Legend color="bg-chart-2">Mbi sistemin</Legend>
                    <Legend color="bg-chart-1">Nën sistemin</Legend>
                  </p>
                  <BucketChart data={columns} value="differenceCents" onOpen={open} />
                </Panel>
              </div>
              <Panel title="Saktësia" icon={CircleCheck}>
                <div className="flex flex-col items-center gap-5 text-center">
                  <Ring part={summary.withinTolerance} whole={summary.count} className="size-44 text-xl" />
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{summary.withinTolerance} nga {summary.count}</span>{" "}
                    {summary.count === 1 ? "barazim" : "barazime"} me diferencë deri në {formatEUR(TOLERANCE_CENTS)}
                  </p>
                </div>
              </Panel>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
              <Panel title="Sipas arkave" icon={Store}><RankedBars groups={stats.registers} /></Panel>
              {employee === null && (
                <Panel title="Sipas arkatarëve" icon={Users}><RankedBars groups={stats.employees} /></Panel>
              )}
              <Panel title="Pagesat dhe faturat" icon={Receipt}>
                <dl className="-my-3 divide-y text-sm tabular-nums">
                  {stats.details.map(([label, cents]) => (
                    <div key={label} className="flex justify-between gap-3 py-3">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-medium">{formatEUR(cents)}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            </div>

            {employee === null && (
              <Panel title="Përmbledhje për çdo arkatar" icon={Users}>
                <EmployeeTable rows={stats.employeeSummaries} onOpen={(name) => {
                  setChosen(name);
                  window.scrollTo({ top: 0 });
                }} />
              </Panel>
            )}

            <Panel title="Të gjitha shifrat" icon={Table2}><BucketTable rows={used} onOpen={open} /></Panel>
          </div>
        )}
      </div>
      {summary.count > 0 && <PrintReport stats={stats} period={period} />}
    </>
  );
}
