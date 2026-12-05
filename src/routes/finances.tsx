import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Download, FileText, Upload, Wallet } from "lucide-react";
import { parseTransactions, toCsv } from "@/lib/treasury-csv";
import { buildTreasuryPdf } from "@/lib/treasury-pdf";
import { PageHeading } from "@/components/PageHeading";

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
import { toast } from "sonner";
import { AccessDenied, RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BoardDues } from "@/components/BoardDues";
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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
    categorie: "Cotisation",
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
      setForm({ type: "Entrée", montant: "", categorie: "Cotisation", description: "" });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["cash-balance"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const fileRef = useRef<HTMLInputElement>(null);
  const importCsv = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 2 * 1024 * 1024) throw new Error("Fichier trop volumineux (2 Mo max).");
      const { valid, errors } = parseTransactions(await file.text());
      if (!valid.length) throw new Error(errors[0] ?? "Aucune ligne valide.");
      if (!window.confirm(`Importer ${valid.length} opération(s) ?${errors.length ? ` ${errors.length} ligne(s) ignorée(s).` : ""}`)) return null;
      const { error } = await supabase
        .from("transactions")
        .insert(valid.map((v) => ({ ...v, created_by: perms.userId })));
      if (error) throw error;
      return { ok: valid.length, skipped: errors.length };
    },
    onSuccess: (r) => {
      if (!r) return;
      toast.success(`${r.ok} opération(s) importée(s)${r.skipped ? `, ${r.skipped} ignorée(s)` : ""}`);
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["cash-balance"] });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => { if (fileRef.current) fileRef.current.value = ""; },
  });
  const stamp = () => new Date().toISOString().slice(0, 10);
  const exportPdf = async () => {
    try {
      saveBlob(await buildTreasuryPdf(tx), `rapport-tresorerie-${stamp()}.pdf`);
    } catch {
      toast.error("Impossible de générer le rapport PDF.");
    }
  };

  if (perms.loading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!perms.canViewFinance)
    return (
      <AccessDenied message="La trésorerie est réservée aux pôles Administration et Direction & Stratégie." />
    );

  const entrees = tx.filter((t) => t.type === "Entrée").reduce((a, t) => a + t.montant, 0);
  const depenses = tx.filter((t) => t.type !== "Entrée").reduce((a, t) => a + t.montant, 0);

  return (
    <div className="space-y-4">
      <PageHeading title="Trésorerie" icon={Wallet} />

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={!tx.length}
          onClick={() => saveBlob(new Blob([toCsv(tx)], { type: "text/csv;charset=utf-8" }), `tresorerie-${stamp()}.csv`)}>
          <Download className="size-4" /> Exporter CSV
        </Button>
        <Button variant="outline" size="sm" disabled={!tx.length} onClick={exportPdf}>
          <FileText className="size-4" /> Rapport PDF
        </Button>
        {perms.canFinance && (
          <>
            <Button variant="outline" size="sm" disabled={importCsv.isPending} onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" /> {importCsv.isPending ? "Import…" : "Importer CSV"}
            </Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv.mutate(f); }} />
          </>
        )}
      </div>
      {perms.canFinance && (
        <p className="text-xs text-muted-foreground">
          Format CSV : date;type;categorie;description;montant (type = Entrée ou Dépense).
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Entrées</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-success">{fcfa(entrees)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Dépenses</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-destructive">{fcfa(depenses)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Solde</p>
          <p className="mt-2 text-xl font-semibold tabular-nums">{fcfa(entrees - depenses)}</p>
        </div>
      </div>

      <BoardDues canEdit={perms.canFinance} userId={perms.userId} />

      <ul className="space-y-2">
        {tx.map((t) => {
          const entree = t.type === "Entrée";
          return (
            <li key={t.id} className="surface-card list-card flex flex-wrap items-center gap-3 p-4">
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
