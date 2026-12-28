import type { MaybeCents } from "@/types/reconciliation";

/** 12250 -> "122.50" */
export function centsToInput(cents: number): string {
  const abs = Math.abs(cents);
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
  return cents < 0 ? `-${text}` : text;
}

/** 123450 -> "€1,234.50"; unknown amounts show as a dash. */
export function formatEUR(cents: MaybeCents): string {
  if (cents === null) return "–";
  const [whole, decimals] = centsToInput(Math.abs(cents)).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ",");
  return `${cents < 0 ? "-" : ""}€${grouped}.${decimals}`;
}

/** Like formatEUR, with an explicit plus sign. */
export function formatSignedEUR(cents: MaybeCents): string {
  return cents !== null && cents > 0 ? `+${formatEUR(cents)}` : formatEUR(cents);
}

/** "2026-12-28" -> "28/12/2026" */
export function formatDate(iso: string): string {
  return iso.split("-").reverse().join("/");
}

export function formatShift(start: string, end: string): string {
  return start || end ? `${start || "?"} – ${end || "?"}` : "";
}

/** Today in the device's own time zone. */
export function todayISO(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
