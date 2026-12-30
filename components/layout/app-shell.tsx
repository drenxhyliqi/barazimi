"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Calculator, ChartColumn, History, Settings } from "lucide-react";
import { LogoutButton } from "@/components/layout/logout-button";
import { SyncStatusText, useSyncUser } from "@/components/layout/sync-status";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { startSync } from "@/lib/sync";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Kalkulatori", icon: Calculator },
  { href: "/history", label: "Historiku", icon: History },
  { href: "/statistics", label: "Statistikat", icon: ChartColumn },
  { href: "/settings", label: "Cilësimet", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const user = useSyncUser();
  const loggingIn = pathname === "/login";
  useEffect(() => (loggingIn ? undefined : startSync()), [loggingIn]);
  if (loggingIn) return <main className="min-h-dvh bg-background">{children}</main>;
  return (
    <div className="min-h-dvh bg-background md:flex print:block print:min-h-0 print:bg-white">
      <aside className="flex items-center gap-3 border-b bg-card px-4 py-3 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:flex-col md:items-stretch md:gap-8 md:border-r md:border-b-0 md:px-4 md:py-6 print:hidden">
        <div className="flex items-center gap-3 md:px-1">
          <Image src="/logo.png" alt="" width={320} height={259} unoptimized priority className="h-9 w-auto md:h-10" />
          <p className="text-lg leading-tight font-semibold tracking-tight">
            VPD Center
            <span className="block text-sm font-normal tracking-normal text-muted-foreground">
              Barazimi i arkave
            </span>
          </p>
        </div>
        {/* On phones, a bar fixed to the bottom of the screen. */}
        <nav
          aria-label="Menyja kryesore"
          className="flex gap-1.5 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:gap-0 max-md:border-t max-md:bg-card max-md:px-[max(0.25rem,env(safe-area-inset-left))] max-md:pb-[env(safe-area-inset-bottom)] md:flex-col"
        >
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center rounded-md font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  "max-md:h-16 max-md:min-w-0 max-md:flex-1 max-md:flex-col max-md:justify-center max-md:gap-1 max-md:text-[0.6875rem] max-md:active:scale-95",
                  "md:gap-3 md:px-3 md:py-3 md:text-base",
                  active ? "text-foreground md:bg-accent" : "text-muted-foreground hover:text-foreground md:hover:bg-muted",
                )}
              >
                <Icon className={cn("size-6 shrink-0", active && "text-primary")} aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3 md:mt-auto md:ml-0 md:flex-col md:items-start md:gap-5 md:px-2">
          <ThemeSwitch />
          <LogoutButton />
          <p className="hidden text-xs leading-relaxed break-words text-muted-foreground md:block">
            {user && <span className="block font-medium text-foreground">{user}</span>}
            <SyncStatusText />
          </p>
        </div>
      </aside>
      <main className="min-w-0 flex-1 max-md:pb-[calc(4rem+env(safe-area-inset-bottom))] print:pb-0">{children}</main>
    </div>
  );
}
