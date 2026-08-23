import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied, RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fcfa, formatDate, usePermissions } from "@/lib/ectt";

export const Route = createFileRoute("/finances")({
  head: () => ({
    meta: [
      { title: "Trésorerie — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Suivi confidentiel de la caisse du English Club Thierry Togola : cotisations, dépenses et solde en FCFA.",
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

const CATEGORIES = ["Cotisation", "Don", "Événement", "Matériel", "Transport", "Autre"];

function Finances() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    type: "Entrée",
    montant: "",
    categorie: CATEGORIES[0]!,
    description: "",
  });

  const { data: tx = [] } = useQuery({
    queryKey: ["transactions"],
    enabled: perms.canViewFinance,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("transactions").insert({
        type: form.type,
        montant: Number(form.montant) || 0,
        categorie: form.categorie,
        description: form.description,
        created_by: perms.userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Opération enregistrée");
      setForm({ type: "Entrée", montant: "", categorie: CATEGORIES[0]!, description: "" });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (perms.loading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!perms.canViewFinance)
    return (
      <AccessDenied message="La trésorerie est réservée aux pôles Administration et Direction & Stratégie." />
    );

  const entrees = tx.filter((t) => t.type === "Entrée").reduce((a, t) => a + t.montant, 0);
  const depenses = tx.filter((t) => t.type !== "Entrée").reduce((a, t) => a + t.montant, 0);

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <Wallet className="size-6 text-primary" /> Trésorerie
      </h1>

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
                  entree ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"
                }`}
              >
                {entree ? (
                  <ArrowUpRight className="size-4" />
                ) : (
                  <ArrowDownRight className="size-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.categorie}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {t.description || formatDate(t.created_at)}
                </p>
              </div>
              <span className="text-sm font-semibold">{fcfa(t.montant)}</span>
            </li>
          );
        })}
        {!tx.length && (
          <p className="text-sm text-muted-foreground">Aucune opération enregistrée.</p>
        )}
      </ul>

      {perms.canFinance && (
        <section className="surface-card space-y-3 p-5">
          <h2 className="text-lg font-semibold">Nouvelle opération</h2>
          <div className="grid gap-2 md:grid-cols-2">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option>Entrée</option>
              <option>Dépense</option>
            </select>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.categorie}
              onChange={(e) => setForm({ ...form, categorie: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <Input
            type="number"
            placeholder="Montant (FCFA)"
            value={form.montant}
            onChange={(e) => setForm({ ...form, montant: e.target.value })}
          />
          <Input
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <Button onClick={() => add.mutate()} disabled={!form.montant}>
            Enregistrer
          </Button>
        </section>
      )}
    </div>
  );
}
