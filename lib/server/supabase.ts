import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { SyncChanges, SyncState } from "@/lib/validations";

const SETTINGS_ID = "store";
/** Supabase returns at most 1000 rows per request by default. */
const PAGE = 500;

/** Null until SUPABASE_URL and SUPABASE_SECRET_KEY are set. The key bypasses all access rules. */
function connect() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type Database = NonNullable<ReturnType<typeof connect>>;
export const database = connect;

export async function readState(db: Database): Promise<SyncState> {
  const records: unknown[] = [];
  const deleted: Record<string, string> = {};
  for (let last = ""; ; ) {
    const { data, error } = await db
      .from("reconciliations")
      .select("id, data, updated_at")
      .gt("id", last)
      .order("id")
      .limit(PAGE);
    if (error) throw error;
    for (const row of data) {
      if (row.data === null) deleted[row.id] = new Date(row.updated_at).toISOString();
      else records.push(row.data);
    }
    // Stops on an empty page, so a lower row limit in Supabase cannot hide records.
    if (data.length === 0) break;
    last = data[data.length - 1].id;
  }
  const { data: row, error } = await db
    .from("app_settings")
    .select("data, updated_at")
    .eq("id", SETTINGS_ID)
    .maybeSingle();
  if (error) throw error;
  return {
    records: records as SyncState["records"],
    deleted,
    settings: row && { data: row.data, updatedAt: new Date(row.updated_at).toISOString() },
  };
}

/** The database ignores any change older than what it already has (see supabase/schema.sql). */
export async function writeChanges(db: Database, changes: SyncChanges, user: string): Promise<void> {
  const rows = [
    ...changes.records.map((r) => ({ id: r.id, data: { ...r, savedBy: user }, updated_at: r.updatedAt })),
    ...Object.entries(changes.deleted).map(([id, at]) => ({ id, data: null, updated_at: at })),
  ];
  if (rows.length > 0) {
    const { error } = await db.from("reconciliations").upsert(rows);
    if (error) throw error;
  }
  if (changes.settings) {
    const { error } = await db.from("app_settings").upsert({
      id: SETTINGS_ID,
      data: changes.settings.data,
      updated_at: changes.settings.updatedAt,
    });
    if (error) throw error;
  }
}
