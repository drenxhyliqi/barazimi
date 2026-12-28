import type { MaybeCents } from "@/types/reconciliation";

export function differenceTone(cents: MaybeCents): string {
  if (cents === null) return "text-muted-foreground";
  return cents < 0 ? "text-destructive" : "text-positive";
}

export function differenceLabel(cents: MaybeCents): string {
  if (cents === null) return "Shkruaj SISTEMI";
  if (cents === 0) return "E barazuar";
  return cents > 0 ? "ARKA është më e lartë se SISTEMI" : "ARKA është më e ulët se SISTEMI";
}

/** Tinted background to go with differenceTone. */
export function differenceSurface(cents: MaybeCents): string {
  if (cents === null) return "bg-muted";
  return cents < 0 ? "bg-destructive/10" : "bg-positive/10";
}
