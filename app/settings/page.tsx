import type { Metadata } from "next";
import { ClientOnly } from "@/components/layout/client-only";
import { SettingsView } from "@/components/settings/settings-view";

export const metadata: Metadata = { title: "Cilësimet" };

export default function SettingsPage() {
  return (
    <ClientOnly>
      <SettingsView />
    </ClientOnly>
  );
}
