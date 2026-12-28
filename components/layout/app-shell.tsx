"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Calculator, History, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Kalkulatori", icon: Calculator },
  { href: "/history", label: "Historiku", icon: History },
  { href: "/settings", label: "Cilësimet", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh bg-canvas md:flex print:block print:min-h-0 print:bg-white">
      <aside className="flex items-center justify-between gap-2 bg-sidebar px-4 text-sidebar-foreground py-2 md:sticky md:top-0 md:h-dvh md:w-52 md:shrink-0 md:flex-col md:items-stretch md:justify-start md:gap-6 md:px-3 md:py-5 print:hidden">
        <p className="text-sm font-semibold tracking-tight md:px-2 md:text-base">
          VPD Store
          <span className="hidden text-xs font-normal tracking-normal text-white/70 md:block">
            Barazimi i arkës
          </span>
        </p>
        <nav aria-label="Menyja kryesore" className="flex gap-1 md:flex-col">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-white/50",
                  active
                    ? "bg-white font-medium text-primary"
                    : "text-white/80 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="hidden size-4 sm:block" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <p className="hidden px-2 text-xs leading-relaxed text-white/70 md:mt-auto md:block">
          Të dhënat ruhen vetëm në këtë shfletues, në këtë pajisje.
        </p>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
