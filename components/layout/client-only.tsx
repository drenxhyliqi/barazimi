"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const noSubscription = () => () => {};

/** Saved data only exists in the browser, so these views wait for hydration. */
export function ClientOnly({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(noSubscription, () => true, () => false);
  return ready ? children : <p className="p-6 text-sm text-muted-foreground">Duke u hapur…</p>;
}
