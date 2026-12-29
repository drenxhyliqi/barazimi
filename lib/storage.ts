import { backupSchema, draftSchema, recordSchema, settingsSchema } from "@/lib/validations";
import { isDirty, newDraft } from "@/lib/form";
import type { Draft, ReconciliationRecord, Settings } from "@/types/reconciliation";

export const RECORDS_KEY = "vpd.records.v1";
export const SETTINGS_KEY = "vpd.settings.v1";
export const DRAFT_KEY = "vpd.draft.v1";

export const DEFAULT_SETTINGS: Settings = {
  sectionLabels: { cash1: "FILLIMI ARKES", cash2: "MBARIMI ARKES" },
  registers: ["ARKA 1", "ARKA 2", "ARKA 3", "ARKA 4"],
  paymentMethods: ["TEB", "NLB"],
};

const OLD_LABELS = ["Cash count 1", "Cash count 2", "Numërimi 1", "Numërimi 2"];

export interface RecordsState {
  records: ReconciliationRecord[];
  /** Stored entries that could not be read. */
  unreadable: number;
}

/* ---- Change notifications (this tab and others) ---- */

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function parseJSON(raw: string | null): unknown {
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** Same stored text gives the same object, as useSyncExternalStore requires. */
function cached<T>(key: string, parse: (raw: string | null) => T): () => T {
  let last: { raw: string | null; value: T } | undefined;
  return () => {
    const raw = localStorage.getItem(key);
    if (!last || last.raw !== raw) last = { raw, value: parse(raw) };
    return last.value;
  };
}

/* ---- Records ---- */

export const readRecords = cached<RecordsState>(RECORDS_KEY, (raw) => {
  if (raw === null) return { records: [], unreadable: 0 };
  const data = parseJSON(raw);
  if (!Array.isArray(data)) return { records: [], unreadable: 1 };
  const records = data.flatMap((item) => {
    const result = recordSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
  return { records, unreadable: data.length - records.length };
});

/** Throws if the browser refuses to store the data (for example, storage is full). */
function writeRecords(records: ReconciliationRecord[]): void {
  if (readRecords().unreadable > 0) {
    // Never destroy entries we could not read: keep the original text aside.
    localStorage.setItem(
      `${RECORDS_KEY}.unreadable.${Date.now()}`,
      localStorage.getItem(RECORDS_KEY) ?? "",
    );
  }
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  notify();
}

export function findRecord(id: string | null): ReconciliationRecord | undefined {
  return readRecords().records.find((r) => r.id === id);
}

export function saveRecord(record: ReconciliationRecord): void {
  const { records } = readRecords();
  writeRecords(
    records.some((r) => r.id === record.id)
      ? records.map((r) => (r.id === record.id ? record : r))
      : [...records, record],
  );
}

export function deleteRecord(id: string): void {
  writeRecords(readRecords().records.filter((r) => r.id !== id));
  // If it is open in the calculator, what is there becomes an unsaved calculation.
  const draft = readDraft();
  if (draft.recordId === id) {
    writeDraft({ form: draft.form, baseline: newDraft(readSettings()).form, recordId: null });
  }
}

/* ---- Settings ---- */

export const readSettings = cached<Settings>(SETTINGS_KEY, (raw) => {
  const result = settingsSchema.safeParse(parseJSON(raw));
  if (!result.success) return DEFAULT_SETTINGS;
  // Saved settings may still hold earlier defaults; anything customised is kept.
  const { sectionLabels, registers } = result.data;
  const { cash1, cash2 } = sectionLabels;
  return {
    ...result.data,
    registers: registers.join() === "ARKA 1,ARKA 2,ARKA 3" ? DEFAULT_SETTINGS.registers : registers,
    sectionLabels: {
      cash1: OLD_LABELS.includes(cash1) ? DEFAULT_SETTINGS.sectionLabels.cash1 : cash1,
      cash2: OLD_LABELS.includes(cash2) ? DEFAULT_SETTINGS.sectionLabels.cash2 : cash2,
    },
  };
});

export function writeSettings(settings: Settings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  notify();
}

/* ---- Calculation in progress ---- */

export function readDraft(): Draft {
  const result = draftSchema.safeParse(parseJSON(localStorage.getItem(DRAFT_KEY)));
  // An untouched blank form is recreated so its date and payment methods are current.
  if (!result.success || (!result.data.recordId && !isDirty(result.data))) {
    return newDraft(readSettings());
  }
  return result.data;
}

export function writeDraft(draft: Draft): void {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

/* ---- Backup ---- */

export function createBackup(records: ReconciliationRecord[]): string {
  return JSON.stringify(
    {
      app: "vpd-store-reconciliation",
      version: 1,
      exportedAt: new Date().toISOString(),
      records,
    },
    null,
    2,
  );
}

export interface ImportResult {
  added: number;
  updated: number;
  unchanged: number;
}

/**
 * Merges a backup into the saved records. Nothing is deleted, and when both
 * sides have a record the most recently edited one wins. A file with any
 * invalid record is rejected whole.
 */
export function importBackup(text: string): ImportResult {
  const backup = backupSchema.safeParse(parseJSON(text));
  if (!backup.success) {
    throw new Error("Ky nuk është skedar i vlefshëm i VPD Center. Asgjë nuk u importua.");
  }
  const merged = new Map(readRecords().records.map((r) => [r.id, r]));
  const result: ImportResult = { added: 0, updated: 0, unchanged: 0 };
  for (const record of backup.data.records) {
    const current = merged.get(record.id);
    if (current && Date.parse(current.updatedAt) >= Date.parse(record.updatedAt)) {
      result.unchanged++;
      continue;
    }
    result[current ? "updated" : "added"]++;
    merged.set(record.id, record);
  }
  if (result.added + result.updated > 0) writeRecords([...merged.values()]);
  return result;
}
