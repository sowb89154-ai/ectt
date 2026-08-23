import type { ReactNode } from "react";
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useSession } from "@/lib/ectt";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const navigate = useNavigate();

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

  return <AppShell>{children}</AppShell>;
}

export function AccessDenied({ message }: { message?: string }) {
  return (
    <div className="surface-card p-6 text-center">
      <h1 className="text-lg font-semibold">Accès restreint</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {message ??
          "Ce module est réservé aux pôles habilités du bureau ECTT."}
      </p>
    </div>
  );
}
