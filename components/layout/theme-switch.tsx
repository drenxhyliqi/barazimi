"use client";

import { useSyncExternalStore } from "react";
import { Switch } from "@base-ui/react/switch";
import { Moon, Sun } from "lucide-react";
import { isLight, setLight, subscribeTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ThemeSwitch() {
  const light = useSyncExternalStore(subscribeTheme, isLight, () => false);
  return (
    <label className="flex w-fit cursor-pointer items-center gap-2.5">
      <Moon className={cn("size-5 max-[379px]:hidden md:size-6", light ? "text-muted-foreground" : "text-primary")} aria-hidden />
      <Switch.Root
        aria-label="Pamja e çelët"
        checked={light}
        onCheckedChange={setLight}
        className="flex h-7 w-12 shrink-0 items-center rounded-full border border-input bg-white p-0.5 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Switch.Thumb className="size-5.5 rounded-full bg-neutral-900 transition-transform data-checked:translate-x-5" />
      </Switch.Root>
      <Sun className={cn("size-5 max-[379px]:hidden md:size-6", light ? "text-primary" : "text-muted-foreground")} aria-hidden />
    </label>
  );
}
