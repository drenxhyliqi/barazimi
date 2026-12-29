import type { MaybeCents } from "@/types/reconciliation";

/** Up to €2.00 over or under is normal at the till; more than that needs attention. */
export const TOLERANCE_CENTS = 200;

export function differenceAlert(cents: MaybeCents): boolean {
  return cents !== null && Math.abs(cents) > TOLERANCE_CENTS;
}

/** Always the accent colour, over or under. */
export function differenceTone(cents: MaybeCents): string {
  return cents === null ? "text-muted-foreground" : "text-primary";
}

/** Nothing for a plain difference: the sign and arrow already say which way it goes. */
export function differenceLabel(cents: MaybeCents): string | null {
  if (cents === null) return "Shkruaj SISTEMI";
  return cents === 0 ? "E barazuar" : null;
}
