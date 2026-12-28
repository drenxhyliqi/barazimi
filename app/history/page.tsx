import type { Metadata } from "next";
import { HistoryView } from "@/components/history/history-view";
import { ClientOnly } from "@/components/layout/client-only";

export const metadata: Metadata = { title: "Historiku" };

export default function HistoryPage() {
  return (
    <ClientOnly>
      <HistoryView />
    </ClientOnly>
  );
}
