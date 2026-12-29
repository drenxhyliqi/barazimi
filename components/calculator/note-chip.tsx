import Image from "next/image";
import type { Denomination } from "@/types/reconciliation";

export function NoteChip({ denomination }: { denomination: Denomination }) {
  return (
    <Image
      src={`/notes/${denomination}.png`}
      alt={`€${denomination}`}
      width={164}
      height={88}
      // Already small; also keeps every note available at once.
      unoptimized
      loading="eager"
      className="h-8 w-[3.75rem] rounded-[3px]"
    />
  );
}
