import { useId, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-lg border bg-card">
      <h2
        id={id}
        className="flex items-center gap-3 rounded-t-lg border-b bg-muted px-5 py-3.5 text-base leading-tight font-semibold"
      >
        <Icon className="size-6 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 truncate">{title}</span>
      </h2>
      <div className="p-5">{children}</div>
    </section>
  );
}
