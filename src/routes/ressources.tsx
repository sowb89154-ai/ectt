import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { FileAttachment } from "@/components/FileAttachment";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePermissions } from "@/lib/ectt";
import { ATTACHMENT_ACCEPT, uploadAttachment } from "@/lib/media";

export const Route = createFileRoute("/ressources")({
  head: () => ({
    meta: [
      { title: "Ressources pédagogiques — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Bibliothèque du English Club Thierry Togola : grammaire, vocabulaire, audio et supports validés par Pédagogique ou Direction.",
      },
      { property: "og:title", content: "Ressources pédagogiques — ECTT" },
      {
        property: "og:description",
        content: "Supports d'apprentissage validés du club.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Ressources />
    </RequireAuth>
  ),
});

const CATEGORIES = ["Grammaire", "Vocabulaire", "Prononciation", "Culture", "Examens"];
const FORMATS = ["PDF", "Audio", "Vidéo", "Image", "Document", "Lien"];

function formatForFile(file: File) {
  if (file.type === "application/pdf") return "PDF";
  if (file.type.startsWith("audio/")) return "Audio";
  if (file.type.startsWith("video/")) return "Vidéo";
  if (file.type.startsWith("image/")) return "Image";
  return "Document";
}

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
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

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
      let attachmentPath: string | null = null;
      try {
        if (file) {
          if (!perms.userId) throw new Error("Session expirée, reconnectez-vous.");
          attachmentPath = await uploadAttachment("resources", perms.userId, file);
        }
        const { error } = await supabase.from("resources").insert({
          ...form,
          url: form.url.trim(),
          created_by: perms.userId,
          validated: perms.canTeach,
          attachment_path: attachmentPath,
          attachment_name: file?.name ?? null,
          attachment_type: file?.type || null,
        });
        if (error) throw error;
      } catch (error) {
        if (attachmentPath)
          await supabase.storage.from("resources").remove([attachmentPath]);
        throw error;
      }
    },
    onSuccess: () => {
      toast.success(
        perms.canTeach
          ? "Ressource publiée"
          : "Ressource proposée, en attente de validation",
      );
      setForm({ titre: "", categorie: CATEGORIES[0]!, format: FORMATS[0]!, url: "", description: "" });
      setFile(null);
      setFileInputKey((key) => key + 1);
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
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {r.url && (
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-primary underline"
                >
                  Ouvrir le lien
                </a>
              )}
              {r.attachment_path && (
                <FileAttachment
                  bucket="resources"
                  path={r.attachment_path}
                  name={r.attachment_name}
                />
              )}
            </div>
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

      {perms.canProposeResources && (
        <section className="surface-card space-y-3 p-5">
          <h2 className="text-lg font-semibold">
            {perms.canTeach ? "Publier une ressource" : "Proposer une ressource"}
          </h2>
          {!perms.canTeach && (
            <p className="text-sm text-muted-foreground">
              Votre proposition sera visible par tous après validation par Pédagogique ou Direction.
            </p>
          )}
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
            placeholder="Lien (facultatif si vous joignez un fichier)"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
          />
          <Input
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="space-y-1.5">
            <label htmlFor="resource-file" className="text-sm font-medium">
              Fichier (facultatif si vous indiquez un lien, 25 Mo maximum)
            </label>
            <Input
              key={fileInputKey}
              id="resource-file"
              type="file"
              accept={ATTACHMENT_ACCEPT}
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                setFile(selected);
                if (selected) setForm((current) => ({ ...current, format: formatForFile(selected) }));
              }}
              className="cursor-pointer"
            />
          </div>
          <Button
            onClick={() => add.mutate()}
            disabled={!form.titre.trim() || (!form.url.trim() && !file) || add.isPending}
          >
            {add.isPending
              ? perms.canTeach
                ? "Publication…"
                : "Envoi…"
              : perms.canTeach
                ? "Publier"
                : "Proposer"}
          </Button>
        </section>
      )}
    </div>
  );
}
