import {
  backupSchema, deletedSchema, draftSchema, recordSchema, settingsSchema,
  type SyncChanges, type SyncState,
} from "@/lib/validations";
import { isDirty, newDraft } from "@/lib/form";
import type { Draft, ReconciliationRecord, Settings } from "@/types/reconciliation";

export const RECORDS_KEY = "vpd.records.v1";
export const SETTINGS_KEY = "vpd.settings.v1";
export const DRAFT_KEY = "vpd.draft.v1";
/** Record id -> when it was deleted, so that syncing does not bring it back. */
export const DELETED_KEY = "vpd.deleted.v1";
export const SETTINGS_TIME_KEY = "vpd.settings.updated.v1";

export const DEFAULT_SETTINGS: Settings = {
  sectionLabels: { cash1: "FILLIMI ARKES", cash2: "MBARIMI ARKES" },
  employees: [],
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

/** Changes made here by the user, as opposed to those that arrive from the database. */
const changeListeners = new Set<() => void>();
const localChange = () => changeListeners.forEach((listener) => listener());

export function onLocalChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => void changeListeners.delete(listener);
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

function readDeleted(): Record<string, string> {
  return deletedSchema.safeParse(parseJSON(localStorage.getItem(DELETED_KEY))).data ?? {};
}

function writeDeleted(deleted: Record<string, string>): void {
  localStorage.setItem(DELETED_KEY, JSON.stringify(deleted));
}

function forgetDeleted(ids: string[]): void {
  const deleted = readDeleted();
  if (!ids.some((id) => id in deleted)) return;
  writeDeleted(Object.fromEntries(Object.entries(deleted).filter(([id]) => !ids.includes(id))));
}

/** Now, or just after `previous` if another device's clock is ahead of this one. */
function timeAfter(previous: string | undefined): string {
  return new Date(Math.max(Date.now(), previous ? Date.parse(previous) + 1 : 0)).toISOString();
}

export function saveRecord(record: ReconciliationRecord): void {
  const { records } = readRecords();
  const current = records.find((r) => r.id === record.id);
  const next =
    current && Date.parse(record.updatedAt) <= Date.parse(current.updatedAt)
      ? { ...record, updatedAt: timeAfter(current.updatedAt) }
      : record;
  writeRecords(current ? records.map((r) => (r === current ? next : r)) : [...records, next]);
  forgetDeleted([record.id]);
  localChange();
}

export function deleteRecord(id: string): void {
  writeDeleted({ ...readDeleted(), [id]: timeAfter(findRecord(id)?.updatedAt) });
  writeRecords(readRecords().records.filter((r) => r.id !== id));
  // If it is open in the calculator, what is there becomes an unsaved calculation.
  const draft = readDraft();
  if (draft.recordId === id) {
    writeDraft({ form: draft.form, baseline: newDraft(readSettings()).form, recordId: null });
  }
  localChange();
}

/* ---- Settings ---- */

export const readSettings = cached<Settings>(SETTINGS_KEY, (raw) => {
  const stored = parseJSON(raw);
  const result = settingsSchema.safeParse(stored);
  if (!result.success) return DEFAULT_SETTINGS;
  // Saved settings may still hold earlier defaults; anything customised is kept.
  const { sectionLabels, registers } = result.data;
  const { cash1, cash2 } = sectionLabels;
  return {
    ...result.data,
    // Settings that know about cashiers are recent: there, three registers is a choice.
    registers: !("employees" in (stored as object)) && registers.join() === "ARKA 1,ARKA 2,ARKA 3" ? DEFAULT_SETTINGS.registers : registers,
    sectionLabels: {
      cash1: OLD_LABELS.includes(cash1) ? DEFAULT_SETTINGS.sectionLabels.cash1 : cash1,
      cash2: OLD_LABELS.includes(cash2) ? DEFAULT_SETTINGS.sectionLabels.cash2 : cash2,
    },
  };
});

export function writeSettings(settings: Settings): void {
  const time = timeAfter(localStorage.getItem(SETTINGS_TIME_KEY) ?? undefined);
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  localStorage.setItem(SETTINGS_TIME_KEY, time);
  notify();
  localChange();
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
  const deleted = readDeleted();
  const result: ImportResult = { added: 0, updated: 0, unchanged: 0 };
  for (const record of backup.data.records) {
    const current = merged.get(record.id);
    if (current && Date.parse(current.updatedAt) >= Date.parse(record.updatedAt)) {
      result.unchanged++;
      continue;
    }
    result[current ? "updated" : "added"]++;
    // Importing a deleted record restores it, so it has to be newer than the deletion.
    const deletedAt = deleted[record.id];
    merged.set(record.id, deletedAt ? { ...record, updatedAt: timeAfter(deletedAt) } : record);
  }
  if (result.added + result.updated > 0) {
    writeRecords([...merged.values()]);
    forgetDeleted(backup.data.records.map((r) => r.id));
    localChange();
  }
  return result;
}

/* ---- Sync with the database ---- */

/**
 * Merges everything in the database into this browser; the most recently edited
 * version wins. Returns what the database is missing, or null if nothing. Records
 * that exist only here are always sent, never removed: only a deletion removes one.
 */
export function mergeRemote(remote: SyncState): SyncChanges | null {
  const newer = (a: string, b: string | undefined) => !b || Date.parse(a) > Date.parse(b);
  const local = readRecords().records;
  const records = new Map(local.map((r) => [r.id, r]));
  const deleted = new Map(Object.entries(readDeleted()));
  const remoteTimes = new Map(Object.entries(remote.deleted));
  let recordsChanged = false;
  let deletedChanged = false;

  for (const record of remote.records) {
    const { id, updatedAt } = record;
    remoteTimes.set(id, updatedAt);
    const current = records.get(id);
    // The same version, now with the name of whoever saved it.
    const named = current?.updatedAt === updatedAt && current.savedBy !== record.savedBy;
    if (!named && !newer(updatedAt, current?.updatedAt)) continue;
    if (!newer(updatedAt, deleted.get(id))) continue;
    records.set(id, record);
    recordsChanged = true;
    if (deleted.delete(id)) deletedChanged = true;
  }
  for (const [id, at] of Object.entries(remote.deleted)) {
    const current = records.get(id);
    if (current && newer(current.updatedAt, at)) continue;
    if (records.delete(id)) recordsChanged = true;
    if (newer(at, deleted.get(id))) {
      deleted.set(id, at);
      deletedChanged = true;
    }
  }
  if (recordsChanged) writeRecords([...records.values()]);
  if (deletedChanged) writeDeleted(Object.fromEntries(deleted));

  // Settings saved before syncing existed have no time: the database's win over them.
  const hasSettings = localStorage.getItem(SETTINGS_KEY) !== null;
  const settingsTime = localStorage.getItem(SETTINGS_TIME_KEY) ?? new Date(0).toISOString();
  if (remote.settings && (!hasSettings || newer(remote.settings.updatedAt, settingsTime))) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(remote.settings.data));
    localStorage.setItem(SETTINGS_TIME_KEY, remote.settings.updatedAt);
    notify();
  }

  const changes: SyncChanges = {
    records: [...records.values()].filter((r) => newer(r.updatedAt, remoteTimes.get(r.id))),
    deleted: Object.fromEntries([...deleted].filter(([id, at]) => newer(at, remoteTimes.get(id)))),
    settings:
      hasSettings && newer(settingsTime, remote.settings?.updatedAt)
        ? { data: readSettings(), updatedAt: settingsTime }
        : null,
  };
  const nothing = !changes.records.length && !Object.keys(changes.deleted).length && !changes.settings;
  return nothing ? null : changes;
}

/** For logging out. Text that could not be read is kept, as it exists nowhere else. */
export function clearLocalData(): void {
  for (const key of [RECORDS_KEY, SETTINGS_KEY, SETTINGS_TIME_KEY, DELETED_KEY, DRAFT_KEY]) {
    localStorage.removeItem(key);
  }
  notify();
}
