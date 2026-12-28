import { blankForm } from "@/lib/form";
import { DEFAULT_SETTINGS } from "@/lib/storage";
import type { ReconciliationForm } from "@/types/reconciliation";

/** The figures from the paper sheet, with an invented name. */
export function sheetForm(): ReconciliationForm {
  const form = blankForm(DEFAULT_SETTINGS);
  return {
    ...form,
    employee: "Test Cashier",
    register: "ARKA 1",
    date: "2026-12-28",
    shiftStart: "08:00",
    shiftEnd: "16:30",
    cash1: {
      quantities: { ...form.cash1.quantities, 20: "5", 10: "10", 5: "15" },
      hekra: "122.50",
      extras: [],
    },
    cash2: {
      quantities: { ...form.cash2.quantities, 100: "1", 50: "2", 20: "1", 10: "11", 5: "12" },
      hekra: "102.54",
      extras: [],
    },
    payments: [
      { id: "teb", name: "TEB", amount: "36.45" },
      { id: "nlb", name: "NLB", amount: "" },
    ],
    sistemi: "130,98",
  };
}

/** The second sheet: added amounts, many named payments, negative difference. */
export function secondSheetForm(): ReconciliationForm {
  const form = sheetForm();
  const rows = (amounts: string[], name: (i: number) => string) =>
    amounts.map((amount, i) => ({ id: String(i), name: name(i), amount }));
  return {
    ...form,
    register: "ARKA 2",
    shiftStart: "",
    shiftEnd: "",
    cash1: { ...form.cash1, extras: rows(["3,25", "40", "50"], () => "") },
    cash2: {
      quantities: { ...form.cash2.quantities, 100: "3", 50: "19", 20: "26", 10: "23", 5: "23" },
      hekra: "37.05",
      extras: [],
    },
    payments: rows(
      ["258.86", "600", "400", "180", "37,50", "200", "20", "322,73"],
      (i) => (i === 7 ? "NLB" : `Supplier ${i + 1}`),
    ),
    sistemi: "3680,89",
  };
}
