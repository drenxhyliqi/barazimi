import { z } from "zod";
import { calculate, sumCents } from "@/lib/calculations";
import {
  DENOMINATIONS,
  type CalculationInput,
  type CashSectionForm,
  type Denomination,
  type MaybeCents,
  type PaymentForm,
  type ReconciliationForm,
  type ReconciliationRecord,
} from "@/types/reconciliation";

export const REQUIRED = "E detyrueshme";
const QUANTITY_ERROR = "Numër i plotë, 0 ose më shumë";
const MONEY_ERROR = "Shkruaj një shumë si 122.50";
const SUM_ERROR = "Shkruaj shumat si 2.81+18.99+22.80";
const TIME_ERROR = "Shkruaj orën si 08:00";
const MAX_QUANTITY = 99_999;
const MAX_CENTS = 99_999_999_999;

/** Empty counts as 0. Returns null for anything that is not a whole number >= 0. */
export function parseQuantity(raw: string): number | null {
  const text = raw.trim();
  if (text === "") return 0;
  return /^\d{1,5}$/.test(text) ? Number(text) : null;
}

/**
 * Text to integer cents, without going through floating point.
 * Accepts 122.50, 122,50, 1,234.50 and 1.234,50. Empty counts as 0.
 * Something like 1.234 is ambiguous, so it is rejected instead of guessed.
 */
export function parseMoney(raw: string): number | null {
  const text = raw.replace(/[€\s]/g, "");
  if (text === "") return 0;
  let plain = text;
  if (/^\d{1,3}(,\d{3})+\.\d{0,2}$/.test(text)) plain = text.replace(/,/g, "");
  else if (/^\d{1,3}(\.\d{3})+,\d{0,2}$/.test(text)) plain = text.replace(/\./g, "");
  const match = /^(\d{0,9})(?:[.,](\d{0,2}))?$/.exec(plain);
  if (!match || (!match[1] && !match[2])) return null;
  return Number(match[1] || "0") * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/**
 * "2.81+18.99+22.8" to integer cents. A "+" with nothing after it is fine, so the
 * total keeps up while typing. "5 10" is rejected: it is more likely a forgotten
 * "+" than 510.
 */
export function parseMoneySum(raw: string): number | null {
  if (/\d\s+\d/.test(raw)) return null;
  const total = sumCents(raw.split("+").map(parseMoney));
  return total !== null && total <= MAX_CENTS ? total : null;
}

/** "8", "830", "8.30" and "08:30" all work. Returns null if it is not a time. */
export function normalizeTime(raw: string): string | null {
  const text = raw.trim();
  if (text === "") return "";
  const match = /^(\d{1,2})[:.,]?(\d{2})?$/.exec(text);
  if (!match || Number(match[1]) > 23 || Number(match[2] ?? 0) > 59) return null;
  return `${match[1].padStart(2, "0")}:${match[2] ?? "00"}`;
}

const requiredMoney = (raw: string): MaybeCents =>
  raw.trim() === "" ? null : parseMoney(raw);

/** Live values for the calculation engine; safe to call on half-typed input. */
export function formToInput(form: ReconciliationForm): CalculationInput {
  const rows = (list: PaymentForm[]) => list.map((p) => ({ amountCents: parseMoney(p.amount) }));
  const section = (s: CashSectionForm) => ({
    quantities: Object.fromEntries(
      DENOMINATIONS.map((d) => [d, parseQuantity(s.quantities[d])]),
    ) as Record<Denomination, number | null>,
    hekraCents: parseMoney(s.hekra),
    extras: rows(s.extras),
  });
  return {
    cash1: section(form.cash1),
    cash2: section(form.cash2),
    payments: form.payments.map((p) => ({ amountCents: parseMoneySum(p.amount) })),
    kthimet: rows(form.kthimet),
    paFatur: rows(form.paFatur),
    fatura: rows(form.fatura),
    sistemiCents: requiredMoney(form.sistemi),
  };
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const perDenomination = <T extends z.ZodType>(value: T) =>
  z.object({
    500: value,
    200: value,
    100: value,
    50: value,
    20: value,
    10: value,
    5: value,
  });

const requiredText = z.string().trim().min(1, REQUIRED).max(120, "Shumë e gjatë");
const dateText = z.string().min(1, REQUIRED).refine(isRealDate, "Data nuk është e saktë");
const timeText = z.union(
  [z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)],
  TIME_ERROR,
);
const notesText = z.string().max(1000, "Shënimet mund të kenë deri në 1000 shkronja");

/* ---- Typed text -> values ready to save ---- */

const parsed = (parse: (raw: string) => number | null, message: string, required = false) =>
  z.string().transform((raw, ctx) => {
    const blank = raw.trim() === "";
    const value = parse(raw);
    if (value === null || (required && blank)) {
      ctx.addIssue({ code: "custom", message: required && blank ? REQUIRED : message });
      return z.NEVER;
    }
    return value;
  });

const timeField = z.string().transform((raw, ctx) => {
  const value = normalizeTime(raw);
  if (value === null) {
    ctx.addIssue({ code: "custom", message: TIME_ERROR });
    return z.NEVER;
  }
  return value;
});

const quantityField = parsed(parseQuantity, QUANTITY_ERROR);
const moneyField = parsed(parseMoney, MONEY_ERROR);
const requiredMoneyField = parsed(parseMoney, MONEY_ERROR, true);

const nameField = z.string().trim().max(120, "Shumë e gjatë");

/** Amounts with an optional name; rows left empty are dropped. */
const amountRowsSchema = z
  .array(
    z
      .object({ id: z.string(), name: nameField, amount: moneyField })
      .transform(({ id, name, amount }) => ({ id, name, amountCents: amount })),
  )
  .transform((rows) => rows.filter((row) => row.name || row.amountCents));

const sectionFormSchema = z
  .object({
    quantities: perDenomination(quantityField),
    hekra: moneyField,
    extras: amountRowsSchema,
  })
  .transform(({ quantities, hekra, extras }) => ({
    quantities,
    hekraCents: hekra,
    extras,
  }));

const paymentFormSchema = z
  .object({
    id: z.string(),
    name: nameField,
    amount: z.string().transform((raw, ctx) => {
      const amountCents = parseMoneySum(raw);
      if (amountCents === null) {
        ctx.addIssue({ code: "custom", message: SUM_ERROR });
        return z.NEVER;
      }
      return { amountCents, ...(raw.includes("+") && { entry: raw.trim() }) };
    }),
  })
  .superRefine((p, ctx) => {
    if (!p.name && p.amount.amountCents > 0) {
      ctx.addIssue({ code: "custom", path: ["name"], message: "Shkruaj emrin e pagesës" });
    }
  })
  .transform(({ id, name, amount }) => ({ id, name, ...amount }));

const formSchema = z
  .object({
    employee: requiredText,
    register: requiredText,
    date: dateText,
    shiftStart: timeField,
    shiftEnd: timeField,
    cash1: sectionFormSchema,
    cash2: sectionFormSchema,
    payments: z.array(paymentFormSchema),
    kthimet: amountRowsSchema,
    paFatur: amountRowsSchema,
    fatura: amountRowsSchema,
    sistemi: requiredMoneyField,
    notes: notesText,
  })
  .transform(({ sistemi, payments, ...rest }, ctx) => {
    const values = {
      ...rest,
      payments: payments.filter((p) => p.name),
      sistemiCents: sistemi,
    };
    const { arkaCents } = calculate(values);
    if (arkaCents === null) {
      ctx.addIssue({ code: "custom", message: MONEY_ERROR });
      return z.NEVER;
    }
    return { ...values, arkaCents };
  });

export type RecordValues = z.output<typeof formSchema>;
/** Keyed by field path, e.g. "cash1.quantities.20" or "payments.0.amount". */
export type FormErrors = Record<string, string>;

export function validateForm(
  form: ReconciliationForm,
): { values: RecordValues; errors: null } | { values: null; errors: FormErrors } {
  const result = formSchema.safeParse(form);
  if (result.success) return { values: result.data, errors: null };
  const errors: FormErrors = {};
  for (const issue of result.error.issues) errors[issue.path.join(".")] ??= issue.message;
  return { values: null, errors };
}

/* ---- Saved data and imported files ---- */

const quantity = z.number().int().min(0).max(MAX_QUANTITY);
const cents = z.number().int().min(0).max(MAX_CENTS);
const amountRows = z.array(
  z.object({ id: z.string().min(1), name: nameField, amountCents: cents }),
);
const section = z.object({
  quantities: perDenomination(quantity),
  hekraCents: cents,
  // Records saved before added amounts existed do not have this.
  extras: amountRows.default([]),
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const LISTS = ["kthimet", "paFatur", "fatura"] as const;

/** Earlier records had one amount per category (or no KTHIMET at all). */
function upgradeRecord(value: unknown): unknown {
  if (!isObject(value)) return value;
  const next = { ...value };
  for (const key of LISTS) {
    if (next[key] !== undefined) continue;
    const amountCents = next[`${key}Cents`] ?? 0;
    next[key] = amountCents === 0 ? [] : [{ id: key, name: "", amountCents }];
  }
  return next;
}

function upgradeForm(value: unknown): unknown {
  if (!isObject(value)) return value;
  const next = { ...value };
  for (const key of LISTS) {
    const rows = Array.isArray(next[key])
      ? next[key]
      : [{ id: key, name: "", amount: next[key] ?? "" }];
    // The form expects an empty row last. The id is fixed so that a draft and its
    // baseline are upgraded identically.
    const last: unknown = rows.at(-1);
    const hasBlank = isObject(last) && !last.name && !last.amount;
    next[key] = hasBlank ? rows : [...rows, { id: `${key}-blank`, name: "", amount: "" }];
  }
  return next;
}

export const recordSchema: z.ZodType<ReconciliationRecord> = z.preprocess(upgradeRecord, z.object({
  id: z.string().min(1),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  employee: requiredText,
  register: requiredText,
  date: dateText,
  shiftStart: timeText,
  shiftEnd: timeText,
  cash1: section,
  cash2: section,
  payments: z.array(
    z.object({
      id: z.string().min(1),
      name: requiredText,
      amountCents: cents,
      entry: z.string().optional(),
    }),
  ),
  kthimet: amountRows,
  paFatur: amountRows,
  fatura: amountRows,
  arkaCents: z.number().int().min(-MAX_CENTS).max(MAX_CENTS),
  sistemiCents: cents,
  notes: notesText,
  savedBy: z.string().max(254).optional(),
}));

const text = z.string();
const rowsText = z.array(z.object({ id: text, name: text, amount: text }));
const sectionText = z.object({
  quantities: perDenomination(text),
  hekra: text,
  extras: rowsText.default([]),
});
const formTextSchema = z.preprocess(upgradeForm, z.object({
  employee: text,
  register: text,
  date: text,
  shiftStart: text,
  shiftEnd: text,
  cash1: sectionText,
  cash2: sectionText,
  payments: rowsText,
  kthimet: rowsText,
  paFatur: rowsText,
  fatura: rowsText,
  sistemi: text,
  notes: text,
}));

export const draftSchema = z.object({
  form: formTextSchema,
  baseline: formTextSchema,
  recordId: z.string().nullable(),
});

export const settingsSchema = z.object({
  sectionLabels: z.object({ cash1: requiredText, cash2: requiredText }),
  // Settings saved before cashiers could be registered do not have this.
  employees: z.array(requiredText).default([]),
  registers: z.array(requiredText),
  paymentMethods: z.array(requiredText),
});

export const backupSchema = z.object({
  // The original name: changing it would reject backups that were already exported.
  app: z.literal("vpd-store-reconciliation"),
  version: z.literal(1),
  exportedAt: z.string(),
  records: z.array(recordSchema),
});

/* ---- Sync with the database ---- */

/** Deleted record id -> when it was deleted. */
export const deletedSchema = z.record(z.string().min(1), z.iso.datetime());

/** Used both for everything in the database and for the changes sent to it. */
export const syncSchema = z.object({
  records: z.array(recordSchema),
  deleted: deletedSchema,
  settings: z.object({ data: settingsSchema, updatedAt: z.iso.datetime() }).nullable(),
});
/** What the server answers: everything, and who is logged in. */
export const syncResponseSchema = syncSchema.extend({ user: z.string() });
export type SyncState = z.infer<typeof syncSchema>;
export type SyncChanges = SyncState;
