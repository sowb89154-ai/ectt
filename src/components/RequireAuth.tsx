import type { ReactNode } from "react";
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useIsAdmin, useSession } from "@/lib/ectt";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading, userId } = useSession();
  const navigate = useNavigate();
  const { data: isAdmin } = useIsAdmin(userId);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth" });
  }, [loading, session, navigate]);

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Chargement…
      </div>
    );
  }

  return <AppShell isAdmin={!!isAdmin}>{children}</AppShell>;
}
