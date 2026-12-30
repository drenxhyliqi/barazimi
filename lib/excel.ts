import type { CellObject, Row, SheetOptions } from "write-excel-file/browser";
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

const text = (value: string | undefined): Cell => (value ? { value, type: String, format: "@" } : null);
const count = (value: number): Cell => ({ value, type: Number, format: "0" });
const money = (cents: Cents | null): Cell =>
  cents === null ? null : { value: cents / 100, type: Number, format: "#,##0.00" };
const total = (cents: Cents | null): Cell => {
  const cell = money(cents);
  return cell && { ...cell, fontWeight: "bold" };
};

/** Excel dates have no time zone, and the library writes them as UTC. */
const day = (iso: string): Cell => ({ value: new Date(`${iso}T00:00:00Z`), type: Date, format: "dd/mm/yyyy" });
const moment = (iso: string): Cell => {
  const at = new Date(iso);
  return {
    value: new Date(at.getTime() - at.getTimezoneOffset() * 60_000),
    type: Date,
    format: "dd/mm/yyyy hh:mm",
  };
};

const sum = (rows: Payment[]): Cents => rows.reduce((all, row) => all + row.amountCents, 0);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function toSheet<Item>(name: string, columns: Column<Item>[], items: Item[], sticky: number): SheetWithRows {
  const header: Row = columns.map(({ title }) => ({
    value: title,
    type: String,
    fontWeight: "bold",
    textColor: "#ffffff",
    backgroundColor: "#e11218",
    align: "center",
    alignVertical: "center",
    wrap: true,
    height: 48,
  }));
  return {
    sheet: name,
    data: [header, ...items.map((item) => columns.map((column) => column.cell(item)))],
    columns: columns.map(({ width }) => ({ width })),
    stickyRowsCount: 1,
    stickyColumnsCount: sticky,
    orientation: "landscape",
    ...(items.length > 0 && {
      autoFilter: {
        from: { row: 1, column: 1 },
        to: { row: items.length + 1, column: columns.length },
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
    { title: "Data", width: 12, cell: (r) => day(r.date) },
    { title: "Arkatari", width: 24, cell: (r) => text(r.employee) },
    { title: "Arka", width: 12, cell: (r) => text(r.register) },
  ];

  const section = (key: SectionKey): Column<ReconciliationRecord>[] => {
    const label = sectionLabels[key];
    return [
      ...DENOMINATIONS.map((d) => ({
        title: `${label} copë ${d} €`,
        width: 12,
        cell: (r: ReconciliationRecord) => count(r[key].quantities[d]),
      })),
      { title: `${label} HEKRA`, width: 12, cell: (r) => money(r[key].hekraCents) },
      { title: `${label} shuma të shtuara`, width: 14, cell: (r) => money(sum(r[key].extras)) },
      { title: `${label} gjithsej`, width: 14, cell: (r) => total(calculate(r)[key].totalCents) },
    ];
  };

  const isMethod = (payment: Payment) => paymentMethods.some((method) => same(method, payment.name));

  const main: Column<ReconciliationRecord>[] = [
    ...shift,
    { title: "Ora e fillimit", width: 10, cell: (r) => text(r.shiftStart) },
    { title: "Ora e mbarimit", width: 10, cell: (r) => text(r.shiftEnd) },
    ...section("cash1"),
    ...section("cash2"),
    ...paymentMethods.map((method) => ({
      title: `Pagesa ${method}`,
      width: 13,
      cell: (r: ReconciliationRecord) => money(sum(r.payments.filter((p) => same(p.name, method)))),
    })),
    { title: "Pagesa të tjera", width: 13, cell: (r) => money(sum(r.payments.filter((p) => !isMethod(p)))) },
    { title: "Totali i pagesave", width: 13, cell: (r) => total(sum(r.payments)) },
    { title: "FATURA", width: 12, cell: (r) => money(sum(r.fatura)) },
    { title: "KTHIMET", width: 12, cell: (r) => money(sum(r.kthimet)) },
    { title: "PA FATUR", width: 12, cell: (r) => money(sum(r.paFatur)) },
    { title: "ARKA", width: 13, cell: (r) => total(r.arkaCents) },
    { title: "SISTEMI", width: 13, cell: (r) => total(r.sistemiCents) },
    { title: "DIFERENCA", width: 13, cell: (r) => total(difference(r.arkaCents, r.sistemiCents)) },
    { title: "Shënime", width: 36, cell: (r) => text(r.notes) },
    { title: "Ruajtur nga", width: 26, cell: (r) => text(r.savedBy) },
    { title: "Krijuar më", width: 17, cell: (r) => moment(r.createdAt) },
    { title: "Ndryshuar më", width: 17, cell: (r) => moment(r.updatedAt) },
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
  const details: Column<Entry>[] = [
    ...shift.map((column) => ({ ...column, cell: (e: Entry) => column.cell(e.record) })),
    { title: "Lloji", width: 30, cell: (e) => text(e.kind) },
    { title: "Emri", width: 26, cell: (e) => text(e.row.name) },
    { title: "Shuma", width: 13, cell: (e) => money(e.row.amountCents) },
    { title: "Si u shkrua", width: 30, cell: (e) => text(e.row.entry) },
  ];

  return [toSheet("Barazimet", main, sorted, 3), toSheet("Pagesat dhe shumat", details, entries, 0)];
}
