// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { toRecord } from "@/lib/form";
import {
  DEFAULT_SETTINGS, SETTINGS_KEY, createBackup, deleteRecord, importBackup, mergeRemote,
  readRecords, readSettings, saveRecord, writeSettings,
} from "@/lib/storage";
import { validateForm, type SyncState } from "@/lib/validations";
import { sheetForm } from "./fixtures";

const record = (id: string, updatedAt = "2026-01-01T00:00:00.000Z", notes = "") => ({
  ...toRecord(validateForm(sheetForm()).values!, undefined, id), updatedAt, notes,
});
const remote = (state: Partial<SyncState> = {}): SyncState => ({
  records: [], deleted: {}, settings: null, ...state,
});
const ids = () => readRecords().records.map((r) => r.id);
const LATER = "2026-02-01T00:00:00.000Z";
const FUTURE = "2099-01-01T00:00:00.000Z";

beforeEach(() => localStorage.clear());

describe("mergeRemote", () => {
  it("uploads what only this browser has, and keeps it here", () => {
    saveRecord(record("a"));
    expect(mergeRemote(remote())?.records.map((r) => r.id)).toEqual(["a"]);
    expect(ids()).toEqual(["a"]);
  });
  it("downloads into an empty browser, then has nothing to send", () => {
    const state = remote({ records: [record("a")], settings: { data: { ...DEFAULT_SETTINGS, registers: ["X"] }, updatedAt: LATER } });
    expect(mergeRemote(state)).toBeNull();
    expect(ids()).toEqual(["a"]);
    expect(readSettings().registers).toEqual(["X"]);
    expect(mergeRemote(state)).toBeNull();
  });
  it("keeps the most recently edited version on either side", () => {
    saveRecord(record("a", LATER, "mine"));
    saveRecord(record("b", undefined, "mine"));
    const changes = mergeRemote(remote({ records: [record("a", undefined, "theirs"), record("b", LATER, "theirs")] }));
    expect(changes?.records.map((r) => r.id)).toEqual(["a"]);
    expect(readRecords().records.map((r) => r.notes)).toEqual(["mine", "theirs"]);
  });
  it("sends a deletion and does not bring the record back", () => {
    saveRecord(record("a"));
    deleteRecord("a");
    expect(Object.keys(mergeRemote(remote({ records: [record("a")] }))!.deleted)).toEqual(["a"]);
    expect(ids()).toEqual([]);
  });
  it("applies a deletion from another device unless edited later here", () => {
    saveRecord(record("a"));
    saveRecord(record("b", FUTURE));
    const changes = mergeRemote(remote({ deleted: { a: LATER, b: LATER } }));
    expect(ids()).toEqual(["b"]);
    expect(changes?.records.map((r) => r.id)).toEqual(["b"]);
  });
  it("restores a deleted record from a backup", () => {
    saveRecord(record("a"));
    const file = createBackup(readRecords().records);
    mergeRemote(remote({ deleted: { a: LATER } }));
    expect(importBackup(file).added).toBe(1);
    expect(mergeRemote(remote({ deleted: { a: LATER } }))?.records.map((r) => r.id)).toEqual(["a"]);
    expect(ids()).toEqual(["a"]);
  });
  it("wins with an edit even if the other device's clock is ahead", () => {
    mergeRemote(remote({ records: [record("a", FUTURE)] }));
    saveRecord(record("a", LATER, "edited"));
    expect(mergeRemote(remote({ records: [record("a", FUTURE)] }))?.records[0].notes).toBe("edited");
  });
  it("learns who saved a record without sending it again", () => {
    saveRecord(record("a"));
    const state = remote({ records: [{ ...record("a"), savedBy: "x@example.com" }] });
    expect(mergeRemote(state)).toBeNull();
    expect(readRecords().records[0].savedBy).toBe("x@example.com");
  });
  it("uploads settings, but older undated ones give way to the database", () => {
    writeSettings({ ...DEFAULT_SETTINGS, registers: ["MINE"] });
    expect(mergeRemote(remote())?.settings?.data.registers).toEqual(["MINE"]);
    localStorage.clear();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, registers: ["OLD"] }));
    expect(mergeRemote(remote())?.settings?.data.registers).toEqual(["OLD"]);
    mergeRemote(remote({ settings: { data: DEFAULT_SETTINGS, updatedAt: LATER } }));
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
