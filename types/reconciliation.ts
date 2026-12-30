export const DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5] as const;
export type Denomination = (typeof DENOMINATIONS)[number];

export type SectionKey = "cash1" | "cash2";

/** Amounts are integer cents. `null` means "not entered or not valid". */
export type Cents = number;
export type MaybeCents = Cents | null;

export interface CashSectionInput {
  quantities: Record<Denomination, number | null>;
  hekraCents: MaybeCents;
  extras: { amountCents: MaybeCents }[];
}

/** Everything the calculation engine needs. A saved record satisfies this too. */
export interface CalculationInput {
  cash1: CashSectionInput;
  cash2: CashSectionInput;
  payments: { amountCents: MaybeCents }[];
  kthimet: { amountCents: MaybeCents }[];
  paFatur: { amountCents: MaybeCents }[];
  fatura: { amountCents: MaybeCents }[];
  sistemiCents: MaybeCents;
}

export interface CashSection {
  quantities: Record<Denomination, number>;
  hekraCents: Cents;
  /** Amounts added below HEKRA on the sheet, e.g. "+40". The name is optional. */
  extras: Payment[];
}

export interface Payment {
  id: string;
  name: string;
  amountCents: Cents;
  /** The sum as typed, e.g. "2.81+18.99". Only bank payments with several amounts have it. */
  entry?: string;
}

/** What gets saved. Section and payment totals are derived from these values. */
export interface ReconciliationRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  employee: string;
  register: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, or empty */
  shiftStart: string;
  shiftEnd: string;
  cash1: CashSection;
  cash2: CashSection;
  payments: Payment[];
  /** Any number of entries each; names are optional. */
  kthimet: Payment[];
  paFatur: Payment[];
  fatura: Payment[];
  /**
   * ARKA as it was when saved. Early records had it typed by hand or used an
   * earlier formula, so it is kept rather than recalculated. Can be negative.
   */
  arkaCents: Cents;
  sistemiCents: Cents;
  notes: string;
  /** Email of whoever saved it last. Set by the server, so missing until synced. */
  savedBy?: string;
}

/** Raw text exactly as typed. */
export interface CashSectionForm {
  quantities: Record<Denomination, string>;
  hekra: string;
  extras: PaymentForm[];
}

export interface PaymentForm {
  id: string;
  name: string;
  amount: string;
}

export interface ReconciliationForm {
  employee: string;
  register: string;
  date: string;
  shiftStart: string;
  shiftEnd: string;
  cash1: CashSectionForm;
  cash2: CashSectionForm;
  payments: PaymentForm[];
  kthimet: PaymentForm[];
  paFatur: PaymentForm[];
  fatura: PaymentForm[];
  sistemi: string;
  notes: string;
}

/** The calculation in progress, kept on the device so a refresh loses nothing. */
export interface Draft {
  form: ReconciliationForm;
  /** The form as last saved or first opened; differs from `form` when unsaved. */
  baseline: ReconciliationForm;
  /** Set when editing a saved record. */
  recordId: string | null;
}

export interface Settings {
  sectionLabels: Record<SectionKey, string>;
  /** Registered cashiers. While empty, the name is typed by hand. */
  employees: string[];
  registers: string[];
  paymentMethods: string[];
}
