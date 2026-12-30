import { mergeRemote, onLocalChange } from "@/lib/storage";
import { syncSchema } from "@/lib/validations";

/** `local`: not set up, or opened somewhere the backend refuses while there is no login. */
export type SyncStatus = "syncing" | "synced" | "failed" | "local";

export const SYNC_TEXT: Record<SyncStatus, string> = {
  syncing: "Duke u sinkronizuar me Supabase…",
  synced: "Të dhënat janë të ruajtura në Supabase.",
  failed: "Nuk u sinkronizua me Supabase. Të dhënat janë në këtë shfletues dhe do të provohet përsëri.",
  local: "Supabase nuk është i lidhur. Të dhënat ruhen vetëm në këtë shfletues.",
};

const RETRY_MS = 30_000;

let status: SyncStatus = "syncing";
const listeners = new Set<() => void>();

export const readSyncStatus = () => status;
export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
function setStatus(next: SyncStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

async function exchange(): Promise<SyncStatus> {
  const response = await fetch("/api/sync", { cache: "no-store" });
  if (response.status === 503 || response.status === 403) return "local";
  if (!response.ok) return "failed";
  const changes = mergeRemote(syncSchema.parse(await response.json()));
  if (!changes) return "synced";
  const sent = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
  return sent.ok ? "synced" : "failed";
}

let running = false;
let again = false;
let retry: ReturnType<typeof setTimeout> | undefined;

/** Brings this browser and the database to the same state. Never throws. */
export async function sync(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  running = true;
  clearTimeout(retry);
  setStatus("syncing");
  let result: SyncStatus;
  do {
    again = false;
    result = await exchange().catch(() => "failed" as const);
  } while (again);
  running = false;
  setStatus(result);
  if (result === "failed") retry = setTimeout(sync, RETRY_MS);
}

/** Syncs now, after every change, and when the app is opened again or back online. */
export function startSync(): () => void {
  const run = () => void sync();
  const onVisible = () => document.visibilityState === "visible" && run();
  const stop = onLocalChange(run);
  window.addEventListener("online", run);
  document.addEventListener("visibilitychange", onVisible);
  run();
  return () => {
    stop();
    clearTimeout(retry);
    window.removeEventListener("online", run);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
