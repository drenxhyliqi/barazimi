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
      <aside className="flex flex-wrap items-center gap-x-3 gap-y-3 border-b bg-card px-4 py-3 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:flex-col md:flex-nowrap md:items-stretch md:gap-8 md:border-r md:border-b-0 md:px-4 md:py-6 print:hidden">
        <div className="flex items-center gap-3 md:px-1">
          <Image src="/logo.png" alt="" width={320} height={259} unoptimized priority className="h-9 w-auto md:h-10" />
          <p className="text-lg leading-tight font-semibold tracking-tight">
            VPD Center
            <span className="block text-sm font-normal tracking-normal text-muted-foreground">
              Barazimi i arkave
            </span>
          </p>
        </div>
        <nav
          aria-label="Menyja kryesore"
          className="order-last grid w-full grid-cols-4 gap-1 md:order-none md:flex md:flex-col md:gap-1.5"
        >
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-w-0 flex-col items-center justify-center gap-1 rounded-md px-0.5 py-1.5 text-[0.6875rem] font-medium min-[380px]:text-xs sm:flex-row sm:gap-2 sm:py-2.5 sm:text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 md:flex-none md:justify-start md:gap-3 md:px-3 md:py-3 md:text-base",
                  active ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className={cn("size-5 shrink-0 md:size-6", active && "text-primary")} aria-hidden />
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
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
