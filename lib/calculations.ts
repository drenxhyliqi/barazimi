import {
  DENOMINATIONS,
  type CalculationInput,
  type Denomination,
  type MaybeCents,
} from "@/types/reconciliation";

/** Any missing or invalid part makes the sum unknown, never silently smaller. */
export function sumCents(values: readonly MaybeCents[]): MaybeCents {
  let total = 0;
  for (const value of values) {
    if (value === null || !Number.isSafeInteger(value)) return null;
    total += value;
  }
  return total;
}

export function banknoteSubtotal(
  denomination: Denomination,
  quantity: number | null,
): MaybeCents {
  if (quantity === null || !Number.isSafeInteger(quantity) || quantity < 0) return null;
  return denomination * 100 * quantity;
}

export interface SectionTotals {
  subtotals: Record<Denomination, MaybeCents>;
  banknotesCents: MaybeCents;
  totalCents: MaybeCents;
}

/** Section total = banknotes + HEKRA + any added amounts. */
export function sectionTotals(section: CalculationInput["cash1"]): SectionTotals {
  const subtotals = Object.fromEntries(
    DENOMINATIONS.map((d) => [d, banknoteSubtotal(d, section.quantities[d])]),
  ) as Record<Denomination, MaybeCents>;
  const banknotesCents = sumCents(DENOMINATIONS.map((d) => subtotals[d]));
  return {
    subtotals,
    banknotesCents,
    totalCents: sumCents([
      banknotesCents,
      section.hekraCents,
      ...section.extras.map((e) => e.amountCents),
    ]),
  };
}

/** Difference = ARKA - SISTEMI. Unknown until both are known. */
export function difference(arka: MaybeCents, sistemi: MaybeCents): MaybeCents {
  return arka === null || sistemi === null ? null : arka - sistemi;
}

/** ARKA = closing count + payments + FATURA + KTHIMET - PA FATUR - opening count. */
export function arkaTotal(parts: {
  openingCents: MaybeCents;
  closingCents: MaybeCents;
  paymentsCents: MaybeCents;
  faturaCents: MaybeCents;
  kthimetCents: MaybeCents;
  paFaturCents: MaybeCents;
}): MaybeCents {
  const added = sumCents([
    parts.closingCents,
    parts.paymentsCents,
    parts.faturaCents,
    parts.kthimetCents,
  ]);
  const subtracted = sumCents([parts.paFaturCents, parts.openingCents]);
  return added === null || subtracted === null ? null : added - subtracted;
}

export interface Totals {
  /** FILLIMI ARKES, the opening count. */
  cash1: SectionTotals;
  /** MBARIMI ARKES, the closing count. */
  cash2: SectionTotals;
  paymentsCents: MaybeCents;
  kthimetCents: MaybeCents;
  paFaturCents: MaybeCents;
  faturaCents: MaybeCents;
  arkaCents: MaybeCents;
  differenceCents: MaybeCents;
}

export function calculate(input: CalculationInput): Totals {
  const cash1 = sectionTotals(input.cash1);
  const cash2 = sectionTotals(input.cash2);
  const sumRows = (rows: { amountCents: MaybeCents }[]) => sumCents(rows.map((r) => r.amountCents));
  const paymentsCents = sumRows(input.payments);
  const faturaCents = sumRows(input.fatura);
  const kthimetCents = sumRows(input.kthimet);
  const paFaturCents = sumRows(input.paFatur);
  const arkaCents = arkaTotal({
    openingCents: cash1.totalCents,
    closingCents: cash2.totalCents,
    paymentsCents,
    faturaCents,
    kthimetCents,
    paFaturCents,
  });
  return {
    cash1,
    cash2,
    paymentsCents,
    kthimetCents,
    paFaturCents,
    faturaCents,
    arkaCents,
    differenceCents: difference(arkaCents, input.sistemiCents),
  };
}
