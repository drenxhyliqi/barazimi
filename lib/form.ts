import { centsToInput, todayISO } from "@/lib/formatting";
import { parseMoneySum, type RecordValues } from "@/lib/validations";
import {
  DENOMINATIONS,
  type CashSection,
  type CashSectionForm,
  type Denomination,
  type Draft,
  type Payment,
  type PaymentForm,
  type ReconciliationForm,
  type ReconciliationRecord,
  type Settings,
} from "@/types/reconciliation";

/** crypto.randomUUID only exists on https/localhost; the shop may open this by LAN address. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Marks the payment rows every new calculation starts with; their name is fixed. */
export const METHOD_ROW = "method-";

export const blankRow = (): PaymentForm => ({ id: newId(), name: "", amount: "" });

const rowForm = (row: Payment): PaymentForm => ({
  id: row.id,
  name: row.name,
  amount: row.amountCents ? centsToInput(row.amountCents) : "",
});

export const isEmptyRow = (row: PaymentForm) => !row.name.trim() && !row.amount.trim();

/** Keeps an empty row at the end, so there is always somewhere to type. */
export function withBlankRow(rows: PaymentForm[]): PaymentForm[] {
  const last = rows.at(-1);
  return last && isEmptyRow(last) ? rows : [...rows, blankRow()];
}

/** Shows the sum as it was typed, as long as it still matches the saved amount. */
const paymentForm = (payment: Payment): PaymentForm =>
  payment.entry && parseMoneySum(payment.entry) === payment.amountCents
    ? { id: payment.id, name: payment.name, amount: payment.entry }
    : rowForm(payment);

const rowsForm = (rows: Payment[]) => withBlankRow(rows.map(rowForm));

function sectionForm(section?: CashSection): CashSectionForm {
  return {
    quantities: Object.fromEntries(
      DENOMINATIONS.map((d) => [d, section?.quantities[d] ? String(section.quantities[d]) : ""]),
    ) as Record<Denomination, string>,
    hekra: section?.hekraCents ? centsToInput(section.hekraCents) : "",
    extras: (section?.extras ?? []).map(rowForm),
  };
}

export function blankForm(settings: Settings): ReconciliationForm {
  return {
    employee: "",
    register: "",
    date: todayISO(),
    shiftStart: "",
    shiftEnd: "",
    cash1: sectionForm(),
    cash2: sectionForm(),
    payments: settings.paymentMethods.map((name) => ({
      id: `${METHOD_ROW}${newId()}`,
      name,
      amount: "",
    })),
    kthimet: [blankRow()],
    paFatur: [blankRow()],
    fatura: [blankRow()],
    sistemi: "",
    notes: "",
  };
}

export function recordToForm(record: ReconciliationRecord): ReconciliationForm {
  return {
    employee: record.employee,
    register: record.register,
    date: record.date,
    shiftStart: record.shiftStart,
    shiftEnd: record.shiftEnd,
    cash1: sectionForm(record.cash1),
    cash2: sectionForm(record.cash2),
    payments: record.payments.map(paymentForm),
    kthimet: rowsForm(record.kthimet),
    paFatur: rowsForm(record.paFatur),
    fatura: rowsForm(record.fatura),
    sistemi: centsToInput(record.sistemiCents),
    notes: record.notes,
  };
}

export function toRecord(
  values: RecordValues,
  existing: ReconciliationRecord | undefined,
  id = existing?.id ?? newId(),
): ReconciliationRecord {
  const now = new Date().toISOString();
  return { ...values, id, createdAt: existing?.createdAt ?? now, updatedAt: now };
}

export function newDraft(settings: Settings): Draft {
  const form = blankForm(settings);
  return { form, baseline: form, recordId: null };
}

export function draftFromRecord(record: ReconciliationRecord): Draft {
  const form = recordToForm(record);
  return { form, baseline: form, recordId: record.id };
}

/** A copy is a new, unsaved calculation dated today. */
export function draftFromCopy(record: ReconciliationRecord, settings: Settings): Draft {
  return {
    form: { ...recordToForm(record), date: todayISO() },
    baseline: blankForm(settings),
    recordId: null,
  };
}

export function isDirty(draft: Draft): boolean {
  return JSON.stringify(draft.form) !== JSON.stringify(draft.baseline);
}
