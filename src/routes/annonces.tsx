import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Send } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, logAudit, usePermissions } from "@/lib/ectt";

export const Route = createFileRoute("/annonces")({
  head: () => ({
    meta: [
      { title: "Annonces du club — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Toutes les communications officielles du English Club Thierry Togola : séances, événements et informations du bureau.",
      },
      { property: "og:title", content: "Annonces du club — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Séances, événements et informations du bureau ECTT.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Annonces />
    </RequireAuth>
  ),
});

function Annonces() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const { data: items = [], isLoading, isError } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const publish = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("announcements").insert({
        title: title.trim(),
        content: content.trim(),
        published_by: perms.userId,
      });
      if (error) throw error;
      if (perms.userId)
        await logAudit("Annonce publiée", title.trim(), perms.userId, {
          module: "Communication",
          newValue: title.trim(),
        });
    },
    onSuccess: () => {
      toast.success("Annonce publiée");
      setTitle("");
      setContent("");
      qc.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Annonces</h1>

      {perms.canAnnounce && (
        <section className="surface-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Send className="size-5 text-primary" /> Publier une annonce
          </h2>
          <Input
            placeholder="Titre"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Textarea
            rows={4}
            placeholder="Contenu de l'annonce"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <Button onClick={() => publish.mutate()} disabled={!title.trim() || publish.isPending}>
            Publier
          </Button>
        </section>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Chargement des annonces…</p>}
      {isError && (
        <p className="text-sm text-destructive">Impossible de charger les annonces.</p>
      )}
      {items.map((a) => (
        <article key={a.id} className="surface-card p-4">
          <div className="flex items-center gap-2">
            <Megaphone className="size-4 text-primary" />
            <h2 className="text-base font-semibold">{a.title}</h2>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{a.content}</p>
          <p className="mt-3 text-xs text-muted-foreground">{formatDate(a.created_at)}</p>
        </article>
      ))}
      {!items.length && (
        <p className="text-sm text-muted-foreground">Aucune annonce pour le moment.</p>
      )}
    </div>
  );
}
