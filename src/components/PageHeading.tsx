import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function PageHeading({
  title,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  icon: LucideIcon;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="page-heading-icon"><Icon className="size-5" /></span>
          <h1 className="min-w-0 text-2xl font-semibold">{title}</h1>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children && <div className="mt-3 text-sm text-muted-foreground">{children}</div>}
    </header>
  );
}