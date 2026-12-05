import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Send } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { PageHeading } from "@/components/PageHeading";
import { FileAttachment } from "@/components/FileAttachment";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, logAudit, usePermissions } from "@/lib/ectt";
import { ATTACHMENT_ACCEPT, uploadAttachment } from "@/lib/media";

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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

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
      let attachmentPath: string | null = null;
      try {
        if (file) {
          if (!perms.userId) throw new Error("Session expirée, reconnectez-vous.");
          attachmentPath = await uploadAttachment("announcements", perms.userId, file);
        }
        const { error } = await supabase.from("announcements").insert({
          title: title.trim(),
          content: content.trim(),
          published_by: perms.userId,
          attachment_path: attachmentPath,
          attachment_name: file?.name ?? null,
          attachment_type: file?.type || null,
        });
        if (error) throw error;
      } catch (error) {
        if (attachmentPath)
          await supabase.storage.from("announcements").remove([attachmentPath]);
        throw error;
      }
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
      setFile(null);
      setFileInputKey((key) => key + 1);
      qc.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <PageHeading title="Annonces" icon={Megaphone} />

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
          <div className="space-y-1.5">
            <label htmlFor="announcement-file" className="text-sm font-medium">
              Pièce jointe (facultative, 25 Mo maximum)
            </label>
            <Input
              key={fileInputKey}
              id="announcement-file"
              type="file"
              accept={ATTACHMENT_ACCEPT}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="cursor-pointer"
            />
          </div>
          <Button
            onClick={() => publish.mutate()}
            disabled={!title.trim() || publish.isPending}
          >
            {publish.isPending ? "Publication…" : "Publier"}
          </Button>
        </section>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Chargement des annonces…</p>}
      {isError && (
        <p className="text-sm text-destructive">Impossible de charger les annonces.</p>
      )}
      {items.map((a) => (
        <article key={a.id} className="surface-card list-card p-5">
          <div className="flex items-center gap-2">
            <Megaphone className="size-4 text-primary" />
            <h2 className="text-base font-semibold">{a.title}</h2>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{a.content}</p>
          {a.attachment_path && (
            <div className="mt-3">
              <FileAttachment
                bucket="announcements"
                path={a.attachment_path}
                name={a.attachment_name}
              />
            </div>
          )}
          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">{formatDate(a.created_at)}</p>
        </article>
      ))}
      {!items.length && (
        <p className="text-sm text-muted-foreground">Aucune annonce pour le moment.</p>
      )}
    </div>
  );
}
