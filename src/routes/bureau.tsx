import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Layers, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied, RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fullName, logAudit, useDepartments, usePermissions } from "@/lib/ectt";

export const Route = createFileRoute("/bureau")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Bureau exécutif — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Composition du bureau exécutif du English Club Thierry Togola : fonctions, pôles et nominations.",
      },
      { property: "og:title", content: "Bureau exécutif — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Membres nommés du bureau et responsables de pôles.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Bureau />
    </RequireAuth>
  ),
});

function Bureau() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const { data: departments = [] } = useDepartments();
  const [form, setForm] = useState({
    prenom: "",
    nom: "",
    email: "",
    telephone: "",
    fonction: "",
    department_id: "",
  });

  const { data: members = [] } = useQuery({
    queryKey: ["board-members"],
    enabled: perms.isBoard,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("board_members")
        .select("*")
        .eq("active", true)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("board_members").insert({
        prenom: form.prenom,
        nom: form.nom,
        email: form.email,
        telephone: form.telephone,
        fonction: form.fonction || "Membre du bureau",
        department_id: form.department_id || null,
      });
      if (error) throw error;
      if (perms.userId)
        await logAudit("nomination_bureau", `${form.prenom} ${form.nom}`, perms.userId);
    },
    onSuccess: () => {
      toast.success("Nomination enregistrée");
      setForm({ prenom: "", nom: "", email: "", telephone: "", fonction: "", department_id: "" });
      qc.invalidateQueries({ queryKey: ["board-members"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("board_members")
        .update({ active: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Membre retiré du bureau");
      qc.invalidateQueries({ queryKey: ["board-members"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (perms.loading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!perms.isBoard)
    return <AccessDenied message="La composition du bureau est réservée aux membres du bureau." />;

  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <Crown className="size-6 text-gold" /> Bureau exécutif
      </h1>

      <div className="grid gap-3 md:grid-cols-2">
        {members.map((m) => (
          <article key={m.id} className="surface-card flex items-center gap-3 p-4">
            <div className="flex size-11 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
              {(m.prenom[0] ?? "") + (m.nom[0] ?? "")}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{fullName(m)}</p>
              <p className="truncate text-xs text-muted-foreground">{m.fonction}</p>
              <p className="truncate text-xs text-muted-foreground">
                {departments.find((d) => d.id === m.department_id)?.nom ?? "Sans pôle"}
              </p>
            </div>
            {perms.canManageBoard && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Retirer du bureau"
                onClick={() => remove.mutate(m.id)}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            )}
          </article>
        ))}
        {!members.length && (
          <p className="text-sm text-muted-foreground">Aucun membre nommé.</p>
        )}
      </div>

      {perms.canManageBoard && (
        <section className="surface-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Plus className="size-5" /> Nommer un membre du bureau
          </h2>
          <div className="grid gap-2 md:grid-cols-2">
            <Input
              placeholder="Prénom"
              value={form.prenom}
              onChange={(e) => setForm({ ...form, prenom: e.target.value })}
            />
            <Input
              placeholder="Nom"
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
            />
            <Input
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              placeholder="Téléphone"
              value={form.telephone}
              onChange={(e) => setForm({ ...form, telephone: e.target.value })}
            />
            <Input
              placeholder="Fonction"
              value={form.fonction}
              onChange={(e) => setForm({ ...form, fonction: e.target.value })}
            />
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.department_id}
              onChange={(e) => setForm({ ...form, department_id: e.target.value })}
            >
              <option value="">Pôle…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nom}
                </option>
              ))}
            </select>
          </div>
          <Button
            onClick={() => add.mutate()}
            disabled={!form.prenom || !form.nom || add.isPending}
          >
            Enregistrer la nomination
          </Button>
        </section>
      )}

      {perms.canManagePoles && <PolesManager />}
    </div>
  );
}

function PolesManager() {
  const qc = useQueryClient();
  const perms = usePermissions();
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");

  const { data: poles = [] } = useQuery({
    queryKey: ["all-departments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("*").order("nom");
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("departments")
        .insert({ nom: nom.trim(), description: description.trim() });
      if (error) throw error;
      if (perms.userId)
        await logAudit("Création de pôle", nom.trim(), perms.userId, {
          module: "Pôles",
          newValue: nom.trim(),
        });
    },
    onSuccess: () => {
      toast.success("Pôle créé");
      setNom("");
      setDescription("");
      qc.invalidateQueries({ queryKey: ["all-departments"] });
      qc.invalidateQueries({ queryKey: ["departments"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: async (p: { id: string; nom: string; active: boolean }) => {
      const { error } = await supabase
        .from("departments")
        .update({ active: !p.active })
        .eq("id", p.id);
      if (error) throw error;
      if (perms.userId)
        await logAudit("Statut de pôle modifié", p.nom, perms.userId, {
          module: "Pôles",
          oldValue: p.active ? "Actif" : "Inactif",
          newValue: p.active ? "Inactif" : "Actif",
        });
    },
    onSuccess: () => {
      toast.success("Pôle mis à jour");
      qc.invalidateQueries({ queryKey: ["all-departments"] });
      qc.invalidateQueries({ queryKey: ["departments"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="surface-card space-y-3 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Layers className="size-5 text-primary" /> Pôles du club
      </h2>

      <ul className="space-y-2">
        {poles.map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-3 rounded-xl border border-border px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{p.nom}</p>
              <p className="truncate text-xs text-muted-foreground">{p.description}</p>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] ${
                p.active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
              }`}
            >
              {p.active ? "Actif" : "Inactif"}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toggle.mutate({ id: p.id, nom: p.nom, active: p.active })}
            >
              {p.active ? "Désactiver" : "Réactiver"}
            </Button>
          </li>
        ))}
        {!poles.length && <p className="text-sm text-muted-foreground">Aucun pôle enregistré.</p>}
      </ul>

      <div className="grid gap-2 md:grid-cols-2">
        <Input placeholder="Nom du pôle" value={nom} onChange={(e) => setNom(e.target.value)} />
        <Input
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <Button onClick={() => create.mutate()} disabled={!nom.trim() || create.isPending}>
        Créer le pôle
      </Button>
    </section>
  );
}
