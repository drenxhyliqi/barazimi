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

export function SyncStatusText() {
  return <span role="status">{SYNC_TEXT[useSyncStatus()]}</span>;
}
