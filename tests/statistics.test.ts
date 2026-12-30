import { describe, expect, it } from "vitest";
import { toRecord } from "@/lib/form";
import {
  arkaShares, best, buckets, byEmployee, employeeNames, employeeSummaries, groupTotals, inPeriod, niceTicks, periodLabel, previousArka, shiftDate, summarize,
} from "@/lib/statistics";
import { validateForm } from "@/lib/validations";
import type { ReconciliationRecord } from "@/types/reconciliation";
import { sheetForm } from "./fixtures";

const base = toRecord(validateForm(sheetForm()).values!, undefined, "base");
const record = (date: string, arka: number, sistemi = arka, more: Partial<ReconciliationRecord> = {}) => ({
  ...base, id: `${date}-${arka}`, date, arkaCents: arka, sistemiCents: sistemi, payments: [], ...more,
});
const pay = (name: string, amountCents: number) => ({ id: name, name, amountCents });

describe("dates", () => {
  it("moves by whole periods and stays inside short months", () => {
    expect(shiftDate("day", "2026-01-01", -1)).toBe("2025-12-31");
    expect(shiftDate("month", "2026-01-31", 1)).toBe("2026-02-28");
    expect(shiftDate("month", "2026-01-15", -1)).toBe("2025-12-15");
    expect(shiftDate("month", "2026-12-15", 1)).toBe("2027-01-15");
    expect(shiftDate("year", "2028-02-29", -1)).toBe("2027-02-28");
  });
  it("names periods", () => {
    expect(periodLabel("day", "2026-12-30")).toBe("E mërkurë, 30 dhjetor 2026");
    expect(periodLabel("month", "2026-03-01")).toBe("Mars 2026");
  });
});

describe("summarize", () => {
  it("adds up ARKA, SISTEMI and differences in both directions", () => {
    const s = summarize([record("2026-01-01", 10000, 9800), record("2026-01-01", 5000, 5500), record("2026-01-01", 700)]);
    expect(s).toMatchObject({
      count: 3, arkaCents: 15700, sistemiCents: 16000, differenceCents: -300,
      overCents: 200, underCents: -500, withinTolerance: 2,
    });
  });
  it("splits ARKA into cash and banks that add up to it", () => {
    const list = [record("2026-01-01", 10000, 10000, { payments: [pay("TEB", 3000), pay("NLB", 1000), pay("X", 500), pay("Y", 250)] })];
    const shares = arkaShares(list, list, ["TEB", "NLB"]);
    expect(shares).toEqual([
      { name: "Kesh", cents: 5250, slot: 1 }, { name: "TEB", cents: 3000, slot: 2 },
      { name: "NLB", cents: 1000, slot: 3 }, { name: "X", cents: 500, slot: 4 },
      { name: "Të tjera", cents: 250, slot: null },
    ]);
    expect(shares.reduce((t, s) => t + s.cents, 0)).toBe(10000);
  });
  it("keeps a bank's colour when another has no payments", () => {
    const list = [record("2026-01-01", 1000, 1000, { payments: [pay("NLB", 400)] })];
    expect(arkaShares(list, list, ["TEB", "NLB"]).find((s) => s.name === "NLB")?.slot).toBe(3);
  });
});

describe("periods", () => {
  const list = [record("2026-01-31", 100), record("2026-02-01", 200), record("2026-02-28", 300), record("2025-02-01", 400)];
  it("selects exactly the day, month or year", () => {
    expect(inPeriod(list, "day", "2026-02-01")).toHaveLength(1);
    expect(inPeriod(list, "month", "2026-02-10")).toHaveLength(2);
    expect(inPeriod(list, "year", "2026-07-01")).toHaveLength(3);
  });
  it("has a column for every day or month, and they add up", () => {
    const month = buckets(list, "month", "2026-02-10");
    expect(month).toHaveLength(28);
    expect(month.reduce((t, b) => t + b.arkaCents, 0)).toBe(500);
    expect(best(month)?.date).toBe("2026-02-28");
    const year = buckets(list, "year", "2026-02-10");
    expect(year.map((b) => b.arkaCents).slice(0, 3)).toEqual([100, 500, 0]);
    const day = buckets(list, "day", "2026-02-01");
    expect([day.length, day.at(-1)?.date, day.at(-2)?.arkaCents]).toEqual([14, "2026-02-01", 100]);
    expect(best(buckets([], "month", "2026-02-10"))).toBeNull();
  });
  it("compares a running month with the same days of the month before", () => {
    const months = [record("2026-01-05", 100), record("2026-01-25", 900), record("2026-02-05", 150)];
    expect(previousArka(months, "month", "2026-02-10", "2026-02-10")).toEqual({ arkaCents: 100, partial: true });
    expect(previousArka(months, "month", "2026-02-10", "2026-03-10")).toEqual({ arkaCents: 1000, partial: false });
    expect(previousArka(months, "month", "2026-01-10", "2026-03-10")).toBeNull();
  });
});

describe("groupTotals", () => {
  it("joins the same name typed differently, highest first", () => {
    const groups = groupTotals([
      record("2026-01-01", 100, 100, { employee: "Arta" }), record("2026-01-02", 300, 300, { employee: "Beni" }),
      record("2026-01-03", 250, 250, { employee: "arta " }),
    ], "employee");
    expect(groups.map((g) => [g.name, g.arkaCents, g.count])).toEqual([["Arta", 350, 2], ["Beni", 300, 1]]);
  });
});

describe("niceTicks", () => {
  it("covers all values with round steps and includes zero", () => {
    expect(niceTicks([323411, 90000])).toEqual([0, 100000, 200000, 300000, 400000]);
    expect(niceTicks([-1362, 1551])).toEqual([-2000, -1000, 0, 1000, 2000]);
    expect(niceTicks([0, 0])).toEqual([0, 100]);
    expect(niceTicks([-50])).toEqual([-100, 0]);
  });
});

describe("employees", () => {
  const list = [
    record("2026-01-01", 100, 100, { employee: "arta " }), record("2026-01-02", 300, 700, { employee: "Beni" }),
    record("2026-01-03", 250, 250, { employee: "Arta" }),
  ];
  it("lists registered names first and adds others once", () => {
    expect(employeeNames(list, ["Drita", "Arta"])).toEqual(["Drita", "Arta", "Beni"]);
  });
  it("sums up each one, including those without records", () => {
    expect(employeeSummaries(list, ["Drita", "Arta"]).map((e) => [e.name, e.count, e.arkaCents, e.differenceCents, e.withinTolerance]))
      .toEqual([["Arta", 2, 350, 0, 2], ["Beni", 1, 300, -400, 0], ["Drita", 0, 0, 0, 0]]);
    expect(byEmployee(list, "ARTA")).toHaveLength(2);
  });
});
