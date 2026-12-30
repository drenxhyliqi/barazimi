"use client";

import { useSyncExternalStore } from "react";
import { SYNC_TEXT, readSyncStatus, readSyncUser, subscribeSync } from "@/lib/sync";

export function useSyncStatus() {
  return useSyncExternalStore(subscribeSync, readSyncStatus, () => "syncing" as const);
}

/** The logged-in email, once the first sync has finished. */
export function useSyncUser() {
  return useSyncExternalStore(subscribeSync, readSyncUser, () => null);
}

/** Says nothing while all is well, only when records are not reaching the database. */
export function SyncStatusText() {
  const status = useSyncStatus();
  return <span role="status">{(status === "failed" || status === "local") && SYNC_TEXT[status]}</span>;
}
