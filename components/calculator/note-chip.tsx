import type { Denomination } from "@/types/reconciliation";

/** Tints of the real euro banknotes, so each row is recognisable at a glance. */
const COLORS: Record<Denomination, string> = {
  500: "border-[#c9a9dd] bg-[#efe3f6] text-[#67348a]",
  200: "border-[#dcc75c] bg-[#fbf2c4] text-[#6a5605]",
  100: "border-[#9ccfa8] bg-[#dcf1e0] text-[#1f5f35]",
  50: "border-[#efb988] bg-[#fde8d2] text-[#8a4609]",
  20: "border-[#9dbde6] bg-[#dce8f8] text-[#1f4e8c]",
  10: "border-[#eba9a1] bg-[#fbe0dc] text-[#97291f]",
  5: "border-[#bcc2cb] bg-[#e9ebef] text-[#3f4650]",
};

export function NoteChip({ denomination }: { denomination: Denomination }) {
  return (
    <span
      className={`inline-flex h-7 w-14 items-center justify-center rounded-[4px] border text-sm font-semibold ${COLORS[denomination]}`}
    >
      €{denomination}
    </span>
  );
}
