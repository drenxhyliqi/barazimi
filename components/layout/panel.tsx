import { useId, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  icon: Icon,
  action,
  className,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("rounded-lg border bg-background", className)}>
      <div className="flex min-h-11 items-center justify-between gap-2 rounded-t-lg border-b bg-primary/5 px-4 py-1.5">
        <h2 id={id} className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          {Icon && <Icon className="size-4 shrink-0 text-primary" aria-hidden />}
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
