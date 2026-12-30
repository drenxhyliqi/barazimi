"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ERRORS: Record<number, string> = {
  401: "Email-i ose fjalëkalimi nuk është i saktë.",
  429: "Shumë përpjekje. Prit pak dhe provo përsëri.",
  503: "Supabase nuk është i lidhur në këtë server.",
};

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: String(email).trim(), password }),
      });
      // A full load, so nothing cached from before the login is shown.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops everything in memory
      if (response.ok) return window.location.assign("/");
      setError(ERRORS[response.status] ?? "Hyrja dështoi. Provo përsëri.");
    } catch {
      setError("Nuk ka lidhje me serverin. Kontrollo internetin.");
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      {/* method="post" keeps the password out of the address if scripts have not loaded. */}
      <form method="post" onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-lg border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-3 pb-2">
          <Image src="/logo.png" alt="" width={320} height={259} unoptimized priority className="h-10 w-auto" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">VPD Center</h1>
            <p className="text-sm text-muted-foreground">Hyr për të vazhduar</p>
          </div>
        </div>
        <div>
          <Label htmlFor="email" className="mb-1.5">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="username" required autoFocus />
        </div>
        <div>
          <Label htmlFor="password" className="mb-1.5">Fjalëkalimi</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Duke hyrë…" : "Hyr"}
        </Button>
      </form>
    </div>
  );
}
