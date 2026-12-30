"use client";

import { useSyncExternalStore } from "react";
import { SYNC_TEXT, readSyncStatus, subscribeSync } from "@/lib/sync";

export function useSyncStatus() {
  return useSyncExternalStore(subscribeSync, readSyncStatus, () => "syncing" as const);
}

export function SyncStatusText() {
  return <span role="status">{SYNC_TEXT[useSyncStatus()]}</span>;
}
