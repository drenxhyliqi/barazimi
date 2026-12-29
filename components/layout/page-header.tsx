import type { ReactNode } from "react";

export function PageHeader({
  title,
  titleAction,
  description,
  children,
}: {
  title: string;
  titleAction?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-4 pb-8">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          {titleAction}
        </div>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
