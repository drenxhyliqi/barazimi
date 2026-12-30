import { TOLERANCE_CENTS } from "@/components/calculator/difference";
import { calculate } from "@/lib/calculations";
import type { ReconciliationRecord } from "@/types/reconciliation";

export type Period = "day" | "month" | "year";

const MONTHS = [
  "Janar", "Shkurt", "Mars", "Prill", "Maj", "Qershor",
  "Korrik", "Gusht", "Shtator", "Tetor", "Nëntor", "Dhjetor",
];
const SHORT_MONTHS = ["Jan", "Shk", "Mar", "Pri", "Maj", "Qer", "Kor", "Gus", "Sht", "Tet", "Nën", "Dhj"];
const WEEKDAYS = ["E diel", "E hënë", "E martë", "E mërkurë", "E enjte", "E premte", "E shtunë"];

/** How many days the chart shows when one day is selected. */
export const RECENT_DAYS = 14;

/* ---- Dates: YYYY-MM-DD text, so time zones cannot move a record to another day ---- */

const KEY_LENGTH: Record<Period, number> = { day: 10, month: 7, year: 4 };
export const periodKey = (period: Period, date: string) => date.slice(0, KEY_LENGTH[period]);

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toISO = (date: Date) => date.toISOString().slice(0, 10);
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

/** Moves by whole periods. 31 January plus one month is the last day of February. */
export function shiftDate(period: Period, iso: string, amount: number): string {
  const date = toDate(iso);
  if (period === "day") {
    date.setUTCDate(date.getUTCDate() + amount);
    return toISO(date);
  }
  const months = date.getUTCMonth() + amount * (period === "year" ? 12 : 1);
  const year = date.getUTCFullYear() + Math.floor(months / 12);
  const month = ((months % 12) + 12) % 12;
  return toISO(new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), daysInMonth(year, month)))));
}

export function periodLabel(period: Period, iso: string): string {
  const date = toDate(iso);
  const month = MONTHS[date.getUTCMonth()];
  const year = iso.slice(0, 4);
  if (period === "year") return year;
  if (period === "month") return `${month} ${year}`;
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${month.toLowerCase()} ${year}`;
}

/* ---- Totals ---- */

export interface Summary {
  count: number;
  /** The saved ARKA values, which are kept rather than recalculated. */
  arkaCents: number;
  sistemiCents: number;
  differenceCents: number;
  /** Differences over and under, before they cancel out. */
  overCents: number;
  underCents: number;
  /** How many are within the normal €2.00. */
  withinTolerance: number;
  paymentsCents: number;
  /** ARKA that did not come through a bank. */
  cashCents: number;
  faturaCents: number;
  kthimetCents: number;
  paFaturCents: number;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function summarize(records: ReconciliationRecord[]): Summary {
  const totals = records.map((record) => calculate(record));
  const differences = records.map((r) => r.arkaCents - r.sistemiCents);
  const arkaCents = sum(records.map((r) => r.arkaCents));
  const paymentsCents = sum(totals.map((t) => t.paymentsCents ?? 0));
  return {
    count: records.length,
    arkaCents,
    sistemiCents: sum(records.map((r) => r.sistemiCents)),
    differenceCents: sum(differences),
    overCents: sum(differences.filter((d) => d > 0)),
    underCents: sum(differences.filter((d) => d < 0)),
    withinTolerance: differences.filter((d) => Math.abs(d) <= TOLERANCE_CENTS).length,
    paymentsCents,
    cashCents: arkaCents - paymentsCents,
    faturaCents: sum(totals.map((t) => t.faturaCents ?? 0)),
    kthimetCents: sum(totals.map((t) => t.kthimetCents ?? 0)),
    paFaturCents: sum(totals.map((t) => t.paFaturCents ?? 0)),
  };
}

export const inPeriod = (records: ReconciliationRecord[], period: Period, date: string) =>
  records.filter((r) => periodKey(period, r.date) === periodKey(period, date));

/**
 * ARKA of the period before, for comparison. While a period is still running it is
 * compared with the same number of days of the one before, not with all of it.
 */
export function previousArka(
  records: ReconciliationRecord[],
  period: Period,
  date: string,
  today: string,
): { arkaCents: number; partial: boolean } | null {
  const partial = period !== "day" && periodKey(period, date) === periodKey(period, today);
  const until = partial ? shiftDate(period, today, -1) : null;
  const before = inPeriod(records, period, shiftDate(period, date, -1)).filter(
    (r) => until === null || r.date <= until,
  );
  return before.length === 0 ? null : { arkaCents: sum(before.map((r) => r.arkaCents)), partial };
}

export interface Bucket {
  /** A date inside the bucket, to open it. */
  date: string;
  /** Short, for the axis. */
  label: string;
  title: string;
  /** What opening the bucket shows. */
  period: Period;
  count: number;
  arkaCents: number;
  sistemiCents: number;
  differenceCents: number;
}

/** The columns of the charts: recent days, days of the month or months of the year. */
export function buckets(records: ReconciliationRecord[], period: Period, date: string): Bucket[] {
  const inner: Period = period === "year" ? "month" : "day";
  const year = date.slice(0, 4);
  const dates =
    period === "day"
      ? Array.from({ length: RECENT_DAYS }, (_, i) => shiftDate("day", date, i - RECENT_DAYS + 1))
      : period === "month"
        ? Array.from(
            { length: daysInMonth(Number(year), Number(date.slice(5, 7)) - 1) },
            (_, i) => `${date.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`,
          )
        : MONTHS.map((_, i) => `${year}-${String(i + 1).padStart(2, "0")}-01`);

  const groups = groupBy(records, (r) => periodKey(inner, r.date));
  return dates.map((d) => {
    const { count, arkaCents, sistemiCents, differenceCents } = summarize(groups.get(periodKey(inner, d)) ?? []);
    const [, month, day] = d.split("-").map(Number);
    return {
      date: d,
      period: inner,
      label: period === "year" ? SHORT_MONTHS[month - 1] : period === "day" ? `${day}/${month}` : String(day),
      title: periodLabel(inner, d),
      count, arkaCents, sistemiCents, differenceCents,
    };
  });
}

/** The bucket with the highest ARKA, if any is above zero. */
export function best(list: Bucket[]): Bucket | null {
  const top = list.reduce<Bucket | null>((a, b) => (a && a.arkaCents >= b.arkaCents ? a : b), null);
  return top && top.arkaCents > 0 ? top : null;
}

/* ---- Groups ---- */

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

export interface Group extends Summary {
  name: string;
}

/** "arta" and "Arta " are the same person. */
const nameKey = (name: string) => name.trim().toLocaleLowerCase();

/** Registered cashiers first, then any other names found in the records. */
export function employeeNames(records: ReconciliationRecord[], registered: string[]): string[] {
  const names = new Map(registered.map((name) => [nameKey(name), name]));
  const others = records.map((r) => r.employee.trim()).sort((a, b) => a.localeCompare(b));
  for (const name of others) if (!names.has(nameKey(name))) names.set(nameKey(name), name);
  return [...names.values()];
}

export const byEmployee = (records: ReconciliationRecord[], name: string) =>
  records.filter((r) => nameKey(r.employee) === nameKey(name));

/** A summary for every registered cashier, also those without any, and anyone else with records. */
export function employeeSummaries(records: ReconciliationRecord[], registered: string[]): Group[] {
  return employeeNames(records, registered)
    .map((name) => ({ name, ...summarize(byEmployee(records, name)) }))
    .sort((a, b) => b.arkaCents - a.arkaCents);
}

/** Totals per register or cashier, highest ARKA first. */
export function groupTotals(records: ReconciliationRecord[], field: "employee" | "register"): Group[] {
  const groups = groupBy(records, (r) => nameKey(r[field]));
  return [...groups.values()]
    .map((group) => ({ name: group[0][field].trim(), ...summarize(group) }))
    .sort((a, b) => b.arkaCents - a.arkaCents);
}

export interface Share {
  name: string;
  cents: number;
  /** Which chart colour; the same for a bank in every period. Null is "others". */
  slot: number | null;
}

/** Cash and up to three banks have their own colour. */
const BANK_SLOTS = 3;

/** ARKA split into cash and each bank. `allRecords` and `methods` only fix the colours. */
export function arkaShares(
  records: ReconciliationRecord[],
  allRecords: ReconciliationRecord[],
  methods: string[],
): Share[] {
  const order = [...new Set([...methods, ...allRecords.flatMap((r) => r.payments.map((p) => p.name)).sort()])];
  const cents = new Map<string, number>();
  for (const { name, amountCents } of records.flatMap((r) => r.payments)) {
    cents.set(name, (cents.get(name) ?? 0) + amountCents);
  }
  const banks = order.map((name) => ({ name, cents: cents.get(name) ?? 0 }));
  const others = sum(banks.slice(BANK_SLOTS).map((b) => b.cents));
  return [
    { name: "Kesh", cents: summarize(records).cashCents, slot: 1 },
    ...banks.slice(0, BANK_SLOTS).map((bank, i) => ({ ...bank, slot: i + 2 })),
    { name: "Të tjera", cents: others, slot: null },
  ].filter((share) => share.cents !== 0);
}

/* ---- Chart axis ---- */

/** Round amounts for the axis (steps of 1, 2 or 5 times a power of ten), always with zero. */
export function niceTicks(values: number[]): number[] {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  // Never finer than one euro, so the labels stay whole numbers.
  const rough = Math.max((high - low) / 4, 100);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const first = Math.floor(low / step);
  const last = Math.max(Math.ceil(high / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}
