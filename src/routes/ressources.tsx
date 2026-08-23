import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePermissions } from "@/lib/ectt";

export const Route = createFileRoute("/ressources")({
  head: () => ({
    meta: [
      { title: "Ressources pédagogiques — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Bibliothèque du English Club Thierry Togola : grammaire, vocabulaire, audio et supports validés par la Direction.",
      },
      { property: "og:title", content: "Ressources pédagogiques — ECTT" },
      {
        property: "og:description",
        content: "Supports d'apprentissage validés du club.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Ressources />
    </RequireAuth>
  ),
});

const CATEGORIES = ["Grammaire", "Vocabulaire", "Prononciation", "Culture", "Examens"];
const FORMATS = ["PDF", "Audio", "Vidéo", "Lien"];

function Ressources() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    titre: "",
    categorie: CATEGORIES[0]!,
    format: FORMATS[0]!,
    url: "",
    description: "",
  });

  const { data: resources = [] } = useQuery({
    queryKey: ["resources"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resources")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("resources").insert({
        ...form,
        created_by: perms.userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Ressource proposée, en attente de validation");
      setForm({ titre: "", categorie: CATEGORIES[0]!, format: FORMATS[0]!, url: "", description: "" });
      qc.invalidateQueries({ queryKey: ["resources"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const validate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("resources")
        .update({ validated: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Ressource validée");
      qc.invalidateQueries({ queryKey: ["resources"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <BookOpen className="size-6 text-primary" /> Ressources
      </h1>

      <div className="grid gap-3 md:grid-cols-2">
        {resources.map((r) => (
          <article key={r.id} className="surface-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold">{r.titre}</h2>
                <p className="text-xs text-muted-foreground">
                  {r.categorie} · {r.format}
                </p>
              </div>
              {r.validated ? (
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] text-success">
                  Validée
                </span>
              ) : (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                  En attente
                </span>
              )}
            </div>
            {r.description && (
              <p className="mt-2 text-sm text-muted-foreground">{r.description}</p>
            )}
            {r.url && (
              <a
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-sm font-medium text-primary underline"
              >
                Ouvrir la ressource
              </a>
            )}
            {!r.validated && perms.canValidateResources && (
              <Button
                size="sm"
                className="mt-3"
                onClick={() => validate.mutate(r.id)}
              >
                <CheckCircle2 className="mr-1 size-4" /> Valider
              </Button>
            )}
          </article>
        ))}
        {!resources.length && (
          <p className="text-sm text-muted-foreground">Aucune ressource disponible.</p>
        )}
      </div>

      {perms.canTeach && (
        <section className="surface-card space-y-3 p-5">
          <h2 className="text-lg font-semibold">Ajouter une ressource</h2>
          <Input
            placeholder="Titre"
            value={form.titre}
            onChange={(e) => setForm({ ...form, titre: e.target.value })}
          />
          <div className="grid gap-2 md:grid-cols-2">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.categorie}
              onChange={(e) => setForm({ ...form, categorie: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.format}
              onChange={(e) => setForm({ ...form, format: e.target.value })}
            >
              {FORMATS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </div>
          <Input
            placeholder="Lien (https://…)"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
          />
          <Input
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <Button onClick={() => add.mutate()} disabled={!form.titre}>
            Proposer
          </Button>
        </section>
      )}
    </div>
  );
}
