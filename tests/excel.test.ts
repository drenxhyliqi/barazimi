import { describe, expect, it } from "vitest";
import writeExcelFile from "write-excel-file/universal-single-thread";
import { excelSheets } from "@/lib/excel";
import { DEFAULT_SETTINGS } from "@/lib/storage";
import type { ReconciliationRecord } from "@/types/reconciliation";

const quantities = { 500: 0, 200: 0, 100: 1, 50: 2, 20: 0, 10: 0, 5: 3 };
const record: ReconciliationRecord = {
  id: "a", createdAt: "2026-12-28T10:00:00.000Z", updatedAt: "2026-12-28T10:00:00.000Z",
  employee: "Test Cashier", register: "ARKA 1", date: "2026-12-28", shiftStart: "08:00", shiftEnd: "",
  cash1: { quantities, hekraCents: 1050, extras: [{ id: "x", name: "", amountCents: 4000 }] },
  cash2: { quantities, hekraCents: 0, extras: [] },
  payments: [
    { id: "1", name: "teb", amountCents: 3010, entry: "10.10+20" },
    { id: "2", name: "Supplier", amountCents: 500 },
  ],
  kthimet: [], paFatur: [{ id: "3", name: "Uji", amountCents: 250 }], fatura: [],
  // An early record: ARKA typed by hand, unlike the formula.
  arkaCents: 10000, sistemiCents: 10125, notes: "=1+1", savedBy: "ana@example.com",
};
const settings = { ...DEFAULT_SETTINGS, paymentMethods: ["TEB", "NLB"] };

function table(index: number, records = [record]) {
  const [header, ...rows] = excelSheets(records, settings)[index].data as ({ value: unknown } | null)[][];
  return rows.map((row) => Object.fromEntries(header.map((h, i) => [h!.value, row[i]?.value])));
}

describe("excelSheets", () => {
  it("writes one row per record with every amount in euros", () => {
    const [row] = table(0);
    expect(row).toMatchObject({
      Arkatari: "Test Cashier", Arka: "ARKA 1", "Ora e fillimit": "08:00", "Ora e mbarimit": undefined,
      "FILLIMI ARKES copë 50 €": 2, "FILLIMI ARKES HEKRA": 10.5, "FILLIMI ARKES shuma të shtuara": 40,
      "FILLIMI ARKES gjithsej": 265.5, "MBARIMI ARKES gjithsej": 215,
      "Pagesa TEB": 30.1, "Pagesa NLB": 0, "Pagesa të tjera": 5, "Totali i pagesave": 35.1,
      "PA FATUR": 2.5, ARKA: 100, SISTEMI: 101.25, DIFERENCA: -1.25,
      "Shënime": "=1+1", "Ruajtur nga": "ana@example.com",
    });
    expect(row.Data).toEqual(new Date("2026-12-28T00:00:00Z"));
  });
  it("lists every payment and added amount on the second sheet", () => {
    expect(table(1).map((r) => [r.Lloji, r.Emri, r.Shuma, r["Si u shkrua"]])).toEqual([
      ["FILLIMI ARKES shumë e shtuar", undefined, 40, undefined],
      ["Pagesë", "teb", 30.1, "10.10+20"],
      ["Pagesë", "Supplier", 5, undefined],
      ["PA FATUR", "Uji", 2.5, undefined],
    ]);
  });
  it("makes a file, also when there are no payments to list", async () => {
    const bare = { ...record, cash1: record.cash2, payments: [], paFatur: [] };
    for (const records of [[record], [bare]]) {
      const file = await writeExcelFile(excelSheets(records, settings)).toBlob();
      expect(new TextDecoder().decode((await file.arrayBuffer()).slice(0, 2))).toBe("PK");
    }
  });
  it("puts the newest first and leaves the records as they were", () => {
    const records = [record, { ...record, id: "b", date: "2026-12-30" }];
    expect(table(0, records).map((r) => (r.Data as Date).getUTCDate())).toEqual([30, 28]);
    expect(records[0]).toBe(record);
  });
});
