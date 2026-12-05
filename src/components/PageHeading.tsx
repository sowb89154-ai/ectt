import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function PageHeading({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children?: ReactNode }) {
  return (
    <header className="page-heading">
      <div className="flex min-w-0 items-center gap-3">
        <span className="page-heading-icon"><Icon className="size-5" /></span>
        <h1 className="min-w-0 text-2xl font-semibold">{title}</h1>
      </div>
      {children && <div className="mt-3 text-sm text-muted-foreground">{children}</div>}
    </header>
  );
}