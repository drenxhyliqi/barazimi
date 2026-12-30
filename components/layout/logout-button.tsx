"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/layout/confirm-dialog";
import { useSyncStatus, useSyncUser } from "@/components/layout/sync-status";
import { Button } from "@/components/ui/button";
import { isDirty } from "@/lib/form";
import { readDraft } from "@/lib/storage";
import { logOut } from "@/lib/sync";

export function LogoutButton() {
  const user = useSyncUser();
  const status = useSyncStatus();
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  if (status === "local") return null;

  async function leave() {
    setBusy(true);
    if (await logOut()) return;
    setBusy(false);
    toast.error("Nuk dole: disa të dhëna nuk janë ngarkuar ende. Kontrollo internetin dhe provo përsëri.");
  }

  function ask() {
    if (!isDirty(readDraft())) return void leave();
    setConfirmation({
      title: "Të fshihen të dhënat e paruajtura?",
      description: "Te Barazimi ka të dhëna që nuk janë ruajtur në Historik. Nëse del, ato fshihen.",
      action: "Fshi dhe dil",
      onConfirm: () => void leave(),
    });
  }

  return (
    <>
      <Button variant="outline" onClick={ask} disabled={busy} title={user ?? undefined} className="max-sm:size-10 max-sm:px-0">
        <LogOut aria-hidden /> <span className="max-sm:sr-only">{busy ? "Duke dalë…" : "Dil"}</span>
      </Button>
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </>
  );
}
