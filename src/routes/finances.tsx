import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { fcfa, formatDate } from "@/lib/ectt";

export const Route = createFileRoute("/finances")({
  head: () => ({
    meta: [
      { title: "Trésorerie — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Suivi transparent de la caisse du English Club Thierry Togola : cotisations, dépenses et solde en FCFA.",
      },
      { property: "og:title", content: "Trésorerie — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Cotisations, dépenses et solde de la caisse du club.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Finances />
    </RequireAuth>
  ),
});

function Finances() {
  const { data: tx = [] } = useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const entrees = tx.filter((t) => t.type === "Entrée").reduce((a, t) => a + t.montant, 0);
  const depenses = tx.filter((t) => t.type !== "Entrée").reduce((a, t) => a + t.montant, 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Trésorerie</h1>

      <div className="grid grid-cols-3 gap-3">
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Entrées</p>
          <p className="text-sm font-semibold text-success">{fcfa(entrees)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Dépenses</p>
          <p className="text-sm font-semibold text-destructive">{fcfa(depenses)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Solde</p>
          <p className="text-sm font-semibold">{fcfa(entrees - depenses)}</p>
        </div>
      </div>

      <ul className="space-y-2">
        {tx.map((t) => {
          const entree = t.type === "Entrée";
          return (
            <li key={t.id} className="surface-card flex items-center gap-3 p-3">
              <span
                className={`flex size-9 items-center justify-center rounded-full ${
                  entree ? "bg-accent text-success" : "bg-muted text-destructive"
                }`}
              >
                {entree ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.categorie}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {t.description || "—"} · {formatDate(t.created_at)}
                </p>
              </div>
              <p className={`text-sm font-semibold ${entree ? "text-success" : "text-destructive"}`}>
                {entree ? "+" : "−"}
                {fcfa(t.montant)}
              </p>
            </li>
          );
        })}
        {!tx.length && (
          <p className="text-sm text-muted-foreground">Aucune transaction enregistrée.</p>
        )}
      </ul>
    </div>
  );
}
