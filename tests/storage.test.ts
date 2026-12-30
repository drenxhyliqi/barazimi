// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { draftFromCopy, draftFromRecord, isDirty, recordToForm, toRecord } from "@/lib/form";
import { todayISO } from "@/lib/formatting";
import {
  DEFAULT_SETTINGS, RECORDS_KEY, createBackup, deleteRecord, importBackup, readDraft,
  readRecords, readSettings, saveRecord, writeDraft, writeSettings,
} from "@/lib/storage";
import { validateForm } from "@/lib/validations";
import { secondSheetForm, sheetForm } from "./fixtures";

const makeRecord = (id: string) => toRecord(validateForm(sheetForm()).values!, undefined, id);

beforeEach(() => localStorage.clear());

describe("records", () => {
  it("saves, updates in place and deletes", () => {
    saveRecord(makeRecord("a"));
    saveRecord(makeRecord("b"));
    saveRecord({ ...makeRecord("a"), employee: "Changed" });
    expect(readRecords().records.map((r) => r.employee)).toEqual(["Changed", "Test Cashier"]);
    deleteRecord("a");
    expect(readRecords().records.map((r) => r.id)).toEqual(["b"]);
  });
  it("survives the trip through the form unchanged", () => {
    const record = makeRecord("a");
    expect(validateForm(recordToForm(record)).values).toEqual(validateForm(sheetForm()).values);
  });
  it("keeps added amounts through the form", () => {
    const { values } = validateForm(secondSheetForm());
    expect(validateForm(recordToForm(toRecord(values!, undefined, "a"))).values).toEqual(values);
  });
  it("keeps a typed sum after saving and reopening", () => {
    const form = sheetForm();
    form.payments[0].amount = "2.81+18.99+22.8";
    saveRecord(toRecord(validateForm(form).values!, undefined, "a"));
    const [record] = readRecords().records;
    expect(record.payments[0].amountCents).toBe(4460);
    expect(recordToForm(record).payments[0].amount).toBe("2.81+18.99+22.8");
  });
  it("still reads records saved before added amounts existed", () => {
    const old = JSON.parse(JSON.stringify(makeRecord("a")));
    delete old.cash1.extras;
    delete old.cash2.extras;
    for (const key of ["kthimet", "paFatur", "fatura"]) delete old[key];
    old.paFaturCents = 500;
    old.faturaCents = 0;
    old.arkaCents = 20000; // typed by hand: must not be recalculated
    localStorage.setItem(RECORDS_KEY, JSON.stringify([old]));
    expect(readRecords()).toEqual({ records: [makeRecord("a")].map((r) => ({ ...r, arkaCents: 20000, paFatur: [{ id: "paFatur", name: "", amountCents: 500 }], createdAt: old.createdAt, updatedAt: old.updatedAt })), unreadable: 0 });
  });
  it("keeps the original text when some of it cannot be read", () => {
    const raw = JSON.stringify([makeRecord("a"), { broken: true }]);
    localStorage.setItem(RECORDS_KEY, raw);
    expect(readRecords()).toMatchObject({ unreadable: 1 });
    saveRecord(makeRecord("b"));
    expect(readRecords()).toMatchObject({ unreadable: 0 });
    const kept = Object.keys(localStorage).filter((k) => k.includes(".unreadable."));
    expect(kept.map((k) => localStorage.getItem(k))).toEqual([raw]);
  });
});

describe("draft", () => {
  it("restores unsaved work, and unlinks it when its record is deleted", () => {
    const record = makeRecord("a");
    saveRecord(record);
    writeDraft(draftFromRecord(record));
    expect(readDraft().recordId).toBe("a");
    deleteRecord("a");
    expect(readDraft().recordId).toBeNull();
    expect(readDraft().form.sistemi).toBe("130.98");
    expect(isDirty(readDraft())).toBe(true);
  });
  it("restores a draft from when each category had one amount", () => {
    const current = draftFromRecord(makeRecord("a"));
    const old = { ...current.form, kthimet: undefined, paFatur: "4,05", fatura: "" };
    localStorage.setItem("vpd.draft.v1", JSON.stringify({ ...current, form: old, baseline: old }));
    const { form } = readDraft();
    expect([form.kthimet, form.paFatur, form.fatura].map((l) => l.map((r) => r.amount))).toEqual([[""], ["4,05", ""], [""]]);
    expect(isDirty(readDraft())).toBe(false);
  });
  it("copies as a new unsaved calculation dated today", () => {
    const copy = draftFromCopy({ ...makeRecord("a"), date: "2020-01-01" }, DEFAULT_SETTINGS);
    expect(copy.recordId).toBeNull();
    expect(copy.form.date).toBe(todayISO());
    expect(isDirty(copy)).toBe(true);
  });
  it("uses current payment methods for an untouched form", () => {
    writeDraft(readDraft());
    writeSettings({ ...DEFAULT_SETTINGS, paymentMethods: ["TEB", "NLB", "RBKO"] });
    expect(readSettings().paymentMethods).toHaveLength(3);
    expect(readDraft().form.payments.map((p) => p.name)).toEqual(["TEB", "NLB", "RBKO"]);
  });
});

describe("settings", () => {
  it("updates earlier defaults but keeps custom values", () => {
    const old = { registers: ["ARKA 1", "ARKA 2", "ARKA 3"], paymentMethods: ["TEB"], sectionLabels: { cash1: "Numërimi 1", cash2: "Mbyllja" } };
    localStorage.setItem("vpd.settings.v1", JSON.stringify(old));
    expect(readSettings().sectionLabels).toEqual({ cash1: "FILLIMI ARKES", cash2: "Mbyllja" });
    expect(readSettings().registers).toHaveLength(4);
    writeSettings({ ...DEFAULT_SETTINGS, registers: ["ARKA 1", "ARKA 2", "ARKA 3"] });
    expect(readSettings().registers).toHaveLength(3);
    writeSettings({ ...DEFAULT_SETTINGS, registers: ["ARKA 1"] });
    expect(readSettings().registers).toEqual(["ARKA 1"]);
  });
});

describe("employees setting", () => {
  it("is empty in settings saved before it existed", () => {
    const old: Partial<typeof DEFAULT_SETTINGS> = { ...DEFAULT_SETTINGS, registers: ["X"] };
    delete old.employees;
    localStorage.setItem("vpd.settings.v1", JSON.stringify(old));
    expect(readSettings()).toMatchObject({ employees: [], registers: ["X"] });
  });
});

describe("backup", () => {
  it("round-trips to another device and is safe to repeat", () => {
    const file = createBackup([makeRecord("a"), makeRecord("b")]);
    expect(importBackup(file)).toEqual({ added: 2, updated: 0, unchanged: 0 });
    expect(importBackup(file)).toEqual({ added: 0, updated: 0, unchanged: 2 });
  });
  it("keeps whichever version was edited last", () => {
    const old = { ...makeRecord("a"), updatedAt: "2026-01-01T00:00:00.000Z", notes: "old" };
    const recent = { ...old, updatedAt: "2026-02-01T00:00:00.000Z", notes: "new" };
    saveRecord(recent);
    importBackup(createBackup([old]));
    expect(readRecords().records[0].notes).toBe("new");
    deleteRecord("a");
    saveRecord(old);
    expect(importBackup(createBackup([recent])).updated).toBe(1);
    expect(readRecords().records[0].notes).toBe("new");
  });
  it("rejects bad files without changing anything", () => {
    saveRecord(makeRecord("a"));
    const bad = JSON.parse(createBackup([makeRecord("b")]));
    bad.records[0].arkaCents = 1.5;
    for (const file of ["nope", "[]", "{}", JSON.stringify(bad)]) {
      expect(() => importBackup(file)).toThrow(/Asgjë nuk u importua/);
    }
    expect(readRecords().records).toHaveLength(1);
  });
});
