import type { CellObject, Row, SheetOptions } from "write-excel-file/browser";
import { differenceAlert } from "@/components/calculator/difference";
import { calculate, difference } from "@/lib/calculations";
import {
  DENOMINATIONS,
  type Cents,
  type Payment,
  type ReconciliationRecord,
  type SectionKey,
  type Settings,
} from "@/types/reconciliation";

type Cell = CellObject | null;
type SheetWithRows = SheetOptions<Blob> & { data: Row[] };
interface Column<Item> {
  title: string;
  width: number;
  cell: (item: Item) => Cell;
}
/** Neighbouring columns under one coloured heading. */
interface Group<Item> {
  title: string;
  /** Behind the heading, with white text. */
  dark: string;
  /** Behind the column titles and totals, with dark text. */
  light: string;
  columns: Column<Item>[];
}

const GREY = { dark: "#374151", light: "#e5e7eb" };
const BLUE = { dark: "#1e4e79", light: "#dbe8f5" };
const GREEN = { dark: "#1f6650", light: "#d9eee6" };
const AMBER = { dark: "#855310", light: "#fbead0" };
const RED = { dark: "#b30f15", light: "#fbdfe0" };

const INK = "#1f2937";
const LINE = "#d1d5db";
const STRIPE = "#f6f7f9";

export const EXCEL_FONT = { fontFamily: "Arial", fontSize: 11 };

const text = (value: string | undefined): Cell => (value ? { value, type: String, format: "@" } : null);
const centered = (value: string): Cell => {
  const cell = text(value);
  return cell && { ...cell, align: "center" };
};
/** Zeros show as a dash, so the amounts that matter stand out. */
const count = (value: number): Cell => ({ value, type: Number, format: '0;-0;"–"', align: "center" });
const money = (cents: Cents): Cell => ({
  value: cents / 100,
  type: Number,
  format: '#,##0.00;-#,##0.00;"–"',
  align: "right",
});
const total = (cents: Cents | null, backgroundColor: string): Cell =>
  cents === null
    ? null
    : { value: cents / 100, type: Number, format: "#,##0.00", align: "right", fontWeight: "bold", backgroundColor };

/** Green when balanced, red when over the limit that the app warns about. */
const differenceCell = (cents: Cents | null): Cell => {
  const cell = total(cents, AMBER.light);
  if (!cell || cents === null) return null;
  const colors =
    cents === 0
      ? { textColor: "#14532d", backgroundColor: "#d3f0dc" }
      : differenceAlert(cents)
        ? { textColor: "#ffffff", backgroundColor: "#c81e1e" }
        : { textColor: "#6b3f05" };
  return { ...cell, format: "+#,##0.00;-#,##0.00;0.00", ...colors };
};

/** Excel dates have no time zone, and the library writes them as UTC. */
const day = (iso: string): Cell => ({
  value: new Date(`${iso}T00:00:00Z`),
  type: Date,
  format: "dd/mm/yyyy",
  align: "center",
});
const moment = (iso: string): Cell => {
  const at = new Date(iso);
  return {
    value: new Date(at.getTime() - at.getTimezoneOffset() * 60_000),
    type: Date,
    format: "dd/mm/yyyy hh:mm",
    align: "center",
  };
};

const sum = (rows: Payment[]): Cents => rows.reduce((all, row) => all + row.amountCents, 0);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function toSheet<Item>(name: string, groups: Group<Item>[], items: Item[], sticky: number): SheetWithRows {
  const columns = groups.flatMap((group) =>
    // A stronger line marks where each group starts.
    group.columns.map((column, i) => ({
      ...column,
      group,
      edge: i === 0 ? { leftBorderColor: "#9ca3af", leftBorderStyle: "thin" as const } : {},
    })),
  );
  const heading = { type: String, fontWeight: "bold", align: "center", alignVertical: "center" } as const;
  const headings: Row = groups.flatMap((group) => [
    {
      ...heading,
      value: group.title,
      columnSpan: group.columns.length,
      textColor: "#ffffff",
      backgroundColor: group.dark,
      height: 28,
    },
    ...group.columns.slice(1).map(() => null),
  ]);
  const titles: Row = columns.map(({ title, group, edge }) => ({
    ...heading,
    value: title,
    textColor: INK,
    backgroundColor: group.light,
    bottomBorderColor: group.dark,
    bottomBorderStyle: "medium",
    wrap: true,
    height: 38,
    ...edge,
  }));
  const rows: Row[] = items.map((item, i) =>
    columns.map(({ cell, edge }) => ({
      textColor: INK,
      alignVertical: "center",
      height: 21,
      bottomBorderColor: LINE,
      bottomBorderStyle: "thin",
      ...(i % 2 === 1 && { backgroundColor: STRIPE }),
      ...edge,
      ...cell(item),
    })),
  );
  return {
    sheet: name,
    data: [headings, titles, ...rows],
    columns: columns.map(({ width }) => ({ width })),
    stickyRowsCount: 2,
    stickyColumnsCount: sticky,
    showGridLines: false,
    orientation: "landscape",
    ...(items.length > 0 && {
      autoFilter: {
        from: { row: 2, column: 1 },
        to: { row: items.length + 2, column: columns.length },
      },
    }),
  };
}

/** One sheet with a row per record, and one with a row per payment or added amount. */
export function excelSheets(records: ReconciliationRecord[], settings: Settings): SheetWithRows[] {
  const sorted = [...records].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );
  const { sectionLabels, paymentMethods } = settings;

  const shift: Column<ReconciliationRecord>[] = [
    { title: "Data", width: 14, cell: (r) => day(r.date) },
    { title: "Arkatari", width: 26, cell: (r) => text(r.employee) },
    { title: "Arka", width: 13, cell: (r) => text(r.register) },
  ];

  const section = (key: SectionKey, colors: typeof BLUE): Group<ReconciliationRecord> => ({
    title: `${sectionLabels[key]} (copë për kartëmonedhë, shumat në €)`,
    ...colors,
    columns: [
      ...DENOMINATIONS.map((d) => ({
        title: `${d} €`,
        width: 10,
        cell: (r: ReconciliationRecord) => count(r[key].quantities[d]),
      })),
      { title: "HEKRA", width: 12, cell: (r) => money(r[key].hekraCents) },
      { title: "Shuma të shtuara", width: 13, cell: (r) => money(sum(r[key].extras)) },
      { title: "Gjithsej", width: 14, cell: (r) => total(calculate(r)[key].totalCents, colors.light) },
    ],
  });

  const isMethod = (payment: Payment) => paymentMethods.some((method) => same(method, payment.name));

  const main: Group<ReconciliationRecord>[] = [
    { title: "BARAZIMI", ...GREY, columns: shift },
    {
      title: "ORARI",
      ...GREY,
      columns: [
        { title: "Fillimi", width: 11, cell: (r) => centered(r.shiftStart) },
        { title: "Mbarimi", width: 11, cell: (r) => centered(r.shiftEnd) },
      ],
    },
    section("cash1", BLUE),
    section("cash2", GREEN),
    {
      title: "PAGESAT (€)",
      ...AMBER,
      columns: [
        ...paymentMethods.map((method) => ({
          title: method,
          width: 13,
          cell: (r: ReconciliationRecord) => money(sum(r.payments.filter((p) => same(p.name, method)))),
        })),
        { title: "Të tjera", width: 13, cell: (r) => money(sum(r.payments.filter((p) => !isMethod(p)))) },
        { title: "Totali i pagesave", width: 14, cell: (r) => total(sum(r.payments), AMBER.light) },
      ],
    },
    {
      title: "LLOGARITJA (€)",
      ...RED,
      columns: [
        { title: "FATURA", width: 13, cell: (r) => money(sum(r.fatura)) },
        { title: "KTHIMET", width: 13, cell: (r) => money(sum(r.kthimet)) },
        { title: "PA FATUR", width: 13, cell: (r) => money(sum(r.paFatur)) },
        { title: "ARKA", width: 14, cell: (r) => total(r.arkaCents, RED.light) },
        { title: "SISTEMI", width: 14, cell: (r) => total(r.sistemiCents, RED.light) },
        { title: "DIFERENCA", width: 14, cell: (r) => differenceCell(difference(r.arkaCents, r.sistemiCents)) },
      ],
    },
    {
      title: "TË TJERA",
      ...GREY,
      columns: [
        { title: "Shënime", width: 40, cell: (r) => text(r.notes) },
        { title: "Ruajtur nga", width: 30, cell: (r) => text(r.savedBy) },
        { title: "Krijuar më", width: 19, cell: (r) => moment(r.createdAt) },
        { title: "Ndryshuar më", width: 19, cell: (r) => moment(r.updatedAt) },
      ],
    },
  ];

  type Entry = { record: ReconciliationRecord; kind: string; row: Payment };
  const entries: Entry[] = sorted.flatMap((record) =>
    (
      [
        [`${sectionLabels.cash1} shumë e shtuar`, record.cash1.extras],
        [`${sectionLabels.cash2} shumë e shtuar`, record.cash2.extras],
        ["Pagesë", record.payments],
        ["FATURA", record.fatura],
        ["KTHIMET", record.kthimet],
        ["PA FATUR", record.paFatur],
      ] as const
    ).flatMap(([kind, rows]) => rows.map((row) => ({ record, kind, row }))),
  );
  const details: Group<Entry>[] = [
    {
      title: "BARAZIMI",
      ...GREY,
      columns: shift.map((column) => ({ ...column, cell: (e: Entry) => column.cell(e.record) })),
    },
    {
      title: "PAGESA OSE SHUMA",
      ...AMBER,
      columns: [
        { title: "Lloji", width: 34, cell: (e) => text(e.kind) },
        { title: "Emri", width: 28, cell: (e) => text(e.row.name) },
        { title: "Shuma (€)", width: 14, cell: (e) => total(e.row.amountCents, AMBER.light) },
        { title: "Si u shkrua", width: 34, cell: (e) => text(e.row.entry) },
      ],
    },
  ];

  return [toSheet("Barazimet", main, sorted, 3), toSheet("Pagesat dhe shumat", details, entries, 0)];
}
