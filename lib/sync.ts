import { clearLocalData, mergeRemote, onLocalChange } from "@/lib/storage";
import { syncResponseSchema, type SyncState } from "@/lib/validations";

/** `local`: Supabase is not set up. `login`: the session ended. */
export type SyncStatus = "syncing" | "synced" | "failed" | "local" | "login";

export const SYNC_TEXT: Record<SyncStatus, string> = {
  syncing: "Duke u sinkronizuar me Supabase…",
  synced: "Të dhënat janë të ruajtura në Supabase.",
  failed: "Nuk u sinkronizua me Supabase. Të dhënat janë në këtë shfletues dhe do të provohet përsëri.",
  login: "Duhet të hysh përsëri.",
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

let user: string | null = null;
export const readSyncUser = () => user;

async function request(init?: RequestInit): Promise<SyncState | SyncStatus> {
  const response = await fetch("/api/sync", { cache: "no-store", ...init });
  if (response.status === 503) return "local";
  if (response.status === 401) return "login";
  if (!response.ok) return "failed";
  const state = syncResponseSchema.parse(await response.json());
  user = state.user;
  return state;
}

async function exchange(): Promise<SyncStatus> {
  const state = await request();
  if (typeof state === "string") return state;
  const changes = mergeRemote(state);
  if (!changes) return "synced";
  const saved = await request({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
  if (typeof saved === "string") return saved;
  mergeRemote(saved);
  return "synced";
}

let running: Promise<void> | null = null;
let again = false;
let retry: ReturnType<typeof setTimeout> | undefined;

async function run(): Promise<void> {
  clearTimeout(retry);
  setStatus("syncing");
  let result: SyncStatus;
  do {
    again = false;
    result = await exchange().catch(() => "failed" as const);
  } while (again && result !== "login");
  running = null;
  setStatus(result);
  if (result === "failed") retry = setTimeout(sync, RETRY_MS);
  // The session ended. What is in this browser stays and uploads after logging in.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops everything in memory
  if (result === "login") window.location.assign("/login");
}

/** Brings this browser and the database to the same state. Never throws. */
export function sync(): Promise<void> {
  if (running) again = true;
  else running = run();
  return running!;
}

/**
 * Uploads what is left, then logs out and removes the records from this browser.
 * Returns false, changing nothing, if everything could not be uploaded.
 */
export async function logOut(): Promise<boolean> {
  await sync();
  if (status !== "synced") return false;
  const response = await fetch("/api/auth", { method: "DELETE" }).catch(() => null);
  if (!response?.ok) return false;
  clearLocalData();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops everything in memory
  window.location.assign("/login");
  return true;
}

/** Syncs now, after every change, and when the app is opened again or back online. */
export function startSync(): () => void {
  const now = () => void sync();
  const onVisible = () => document.visibilityState === "visible" && now();
  const stop = onLocalChange(now);
  window.addEventListener("online", now);
  document.addEventListener("visibilitychange", onVisible);
  now();
  return () => {
    stop();
    clearTimeout(retry);
    window.removeEventListener("online", now);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
