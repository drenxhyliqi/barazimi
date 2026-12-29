import { describe, expect, it } from "vitest";
import { banknoteSubtotal, calculate, difference, sumCents } from "@/lib/calculations";
import { differenceAlert, differenceLabel } from "@/components/calculator/difference";
import { blankForm } from "@/lib/form";
import { formatDate, formatEUR, formatSignedEUR } from "@/lib/formatting";
import { DEFAULT_SETTINGS } from "@/lib/storage";
import { formToInput, normalizeTime, parseMoney, parseMoneySum, parseQuantity, validateForm } from "@/lib/validations";
import { DENOMINATIONS } from "@/types/reconciliation";
import { secondSheetForm, sheetForm } from "./fixtures";

const rows = (...amounts: string[]) =>
  amounts.map((amount, i) => ({ id: String(i), name: "", amount }));
const totalsOf = (form = sheetForm()) => calculate(formToInput(form));

describe("banknotes", () => {
  it.each(DENOMINATIONS)("€%i × 3", (d) => {
    expect(banknoteSubtotal(d, 3)).toBe(d * 300);
  });
  it("rejects invalid quantities", () => {
    for (const q of [-1, 1.5, NaN, Infinity, null]) expect(banknoteSubtotal(20, q)).toBeNull();
  });
  it("handles large counts exactly", () => {
    expect(banknoteSubtotal(500, 99_999)).toBe(4_999_950_000);
  });
});

describe("the paper sheet", () => {
  it("reproduces every total", () => {
    const t = totalsOf();
    expect(t.cash1.subtotals).toMatchObject({ 20: 10000, 10: 10000, 5: 7500, 500: 0 });
    expect(t.cash1.banknotesCents).toBe(27500);
    expect(t.cash1.totalCents).toBe(39750);
    expect(t.cash2.banknotesCents).toBe(39000);
    expect(t.cash2.totalCents).toBe(49254);
    expect(t.paymentsCents).toBe(3645);
    expect(t.arkaCents).toBe(13149);
    expect(t.differenceCents).toBe(51);
  });
  it("keeps the sections independent", () => {
    const form = sheetForm();
    form.cash1.hekra = "0";
    expect(totalsOf(form).cash1.totalCents).toBe(27500);
    expect(totalsOf(form).cash2.totalCents).toBe(49254);
  });
});

describe("the second paper sheet", () => {
  it("includes added amounts in their own section only", () => {
    const t = totalsOf(secondSheetForm());
    expect(t.cash1.banknotesCents).toBe(27500);
    expect(t.cash1.totalCents).toBe(49075);
    expect(t.cash2.totalCents).toBe(215205);
    expect(t.paymentsCents).toBe(201909);
    expect(t.arkaCents).toBe(368039);
    expect(t.differenceCents).toBe(-50);
  });
  it("saves unnamed added amounts, drops empty rows and flags invalid ones", () => {
    const form = secondSheetForm();
    form.cash1.extras.push({ id: "x", name: "", amount: "" });
    expect(validateForm(form).values!.cash1.extras).toHaveLength(3);
    form.cash1.extras[1].amount = "4o";
    expect(totalsOf(form).cash1.totalCents).toBeNull();
    expect(Object.keys(validateForm(form).errors!)).toEqual(["cash1.extras.1.amount"]);
  });
});

describe("ARKA formula", () => {
  it("adds FATURA and KTHIMET, subtracts PA FATUR", () => {
    const form = { ...sheetForm(), kthimet: rows("10", "0,25"), paFatur: rows("4,05"), fatura: rows("900", "99", "") };
    expect(totalsOf(form).arkaCents).toBe(13149 + 99900 + 1025 - 405);
    expect(validateForm(form).values).toMatchObject({ arkaCents: 113669, fatura: [{ amountCents: 90000 }, { amountCents: 9900 }] });
    expect(totalsOf(form)).toMatchObject({ kthimetCents: 1025, paFaturCents: 405, faturaCents: 99900 });
  });
  it("can be negative, and is unknown when any part is invalid", () => {
    const form = { ...sheetForm(), paFatur: rows("1000") };
    expect(totalsOf(form).arkaCents).toBe(13149 - 100000);
    expect(totalsOf({ ...form, kthimet: rows("5", "x") }).arkaCents).toBeNull();
    expect(totalsOf({ ...form, kthimet: rows("5", "x") }).differenceCents).toBeNull();
  });
});

describe("payments and difference", () => {
  it("adds several methods without floating point drift", () => {
    expect(sumCents([10, 20])).toBe(30);
    const form = sheetForm();
    form.payments = ["0.10", "0.20", "1000.05"].map((amount, i) => ({
      id: String(i),
      name: `P${i}`,
      amount,
    }));
    expect(totalsOf(form).paymentsCents).toBe(100035);
  });
  it("adds amounts typed as a sum", () => {
    const cases: [string, number][] = [
      ["2.81+18.99+22.8", 4460], ["2,81 + 18,99", 2180], ["2.81+", 281], ["36.45", 3645], ["", 0],
    ];
    for (const [raw, cents] of cases) expect(parseMoneySum(raw), raw).toBe(cents);
    for (const bad of ["2.81+x", "5 10", "5-2", "1.234+1"]) expect(parseMoneySum(bad), bad).toBeNull();
    const form = sheetForm();
    form.payments[0].amount = "2.81+18.99+22.8";
    form.payments[1].amount = "10+0.40";
    expect(totalsOf(form).paymentsCents).toBe(5500);
    form.payments[1].amount = "10+x";
    expect(Object.keys(validateForm(form).errors!)).toEqual(["payments.1.amount"]);
  });
  it("alerts only beyond €2.00, over or under", () => {
    for (const ok of [null, 0, 51, 100, -176, 200, -200]) expect(differenceAlert(ok), String(ok)).toBe(false);
    for (const bad of [201, -201, 5000]) expect(differenceAlert(bad), String(bad)).toBe(true);
    expect([null, 0, 51, -500].map(differenceLabel)).toEqual(["Shkruaj SISTEMI", "E barazuar", null, null]);
  });
  it("is positive, negative, zero or unknown", () => {
    expect(difference(13149, 13098)).toBe(51);
    expect(difference(13098, 13149)).toBe(-51);
    expect(difference(500, 500)).toBe(0);
    expect(difference(null, 500)).toBeNull();
    expect(difference(500, null)).toBeNull();
  });
});

describe("empty and invalid input", () => {
  it("treats an empty form as zero, with no difference yet", () => {
    const t = totalsOf(blankForm(DEFAULT_SETTINGS));
    expect(t.cash1.totalCents).toBe(0);
    expect(t.paymentsCents).toBe(0);
    expect(t.differenceCents).toBeNull();
  });
  it("shows an unknown total rather than skipping an invalid entry", () => {
    const form = sheetForm();
    form.cash1.quantities[20] = "-5";
    expect(totalsOf(form).cash1.totalCents).toBeNull();
    expect(totalsOf(form).cash2.totalCents).toBe(49254);
  });
  it("parses quantities", () => {
    expect(["", "0", " 12 "].map(parseQuantity)).toEqual([0, 0, 12]);
    for (const bad of ["-1", "1.5", "abc", "1e3", "100000"]) expect(parseQuantity(bad)).toBeNull();
  });
  it("parses money", () => {
    const cases: [string, number][] = [
      ["", 0], ["0", 0], ["122.50", 12250], ["122,5", 12250], ["12.", 1200], [".5", 50],
      ["1.01", 101], ["19.99", 1999], ["1,234.50", 123450], ["1.234,50", 123450],
      ["€ 1234.05", 123405], ["999999999.99", 99_999_999_999],
    ];
    for (const [raw, cents] of cases) expect(parseMoney(raw), raw).toBe(cents);
    for (const bad of ["-1", "1.234", "1,234", "abc", ".", "1.2.3", "1e5", "12,34.50"]) {
      expect(parseMoney(bad), bad).toBeNull();
    }
  });
});

describe("validation", () => {
  it("accepts the sheet and yields cents", () => {
    expect(validateForm(sheetForm()).values).toMatchObject({ arkaCents: 13149, sistemiCents: 13098 });
  });
  it("lists what is missing", () => {
    const { errors } = validateForm(blankForm(DEFAULT_SETTINGS));
    expect(Object.keys(errors!).sort()).toEqual(["employee", "register", "sistemi"]);
  });
  it("reports field paths, unreal dates and unnamed payments", () => {
    const form = sheetForm();
    form.cash2.quantities[50] = "x";
    form.date = "2026-02-30";
    form.payments.push({ id: "x", name: "", amount: "5" });
    expect(Object.keys(validateForm(form).errors!).sort()).toEqual([
      "cash2.quantities.50", "date", "payments.2.name",
    ]);
  });
  it("drops an extra payment row left empty", () => {
    const form = sheetForm();
    form.payments.push({ id: "x", name: "", amount: "" });
    expect(validateForm(form).values!.payments).toHaveLength(2);
  });
});

describe("times", () => {
  it("understands short 24-hour input", () => {
    expect(["", "8", "830", "8.30", "1630", "16:30", "0:05"].map(normalizeTime)).toEqual([
      "", "08:00", "08:30", "08:30", "16:30", "16:30", "00:05",
    ]);
    for (const bad of ["24:00", "8:60", "abc", "8:3"]) expect(normalizeTime(bad)).toBeNull();
  });
});

describe("formatting", () => {
  it("formats euros and dates", () => {
    expect(formatEUR(123456789)).toBe("€1,234,567.89");
    expect(formatEUR(5)).toBe("€0.05");
    expect(formatSignedEUR(51)).toBe("+€0.51");
    expect(formatSignedEUR(-51)).toBe("-€0.51");
    expect(formatSignedEUR(0)).toBe("€0.00");
    expect(formatDate("2026-12-28")).toBe("28/12/2026");
  });
});
