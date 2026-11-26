import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles, Send, Trash2, MessageCircle, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { usePermissions, fullName, type Profile } from "@/lib/ectt";
import { uploadToBucket, useStoryMediaUrl, isVideo, isAudio } from "@/lib/media";

export const Route = createFileRoute("/stories")({
  head: () => ({
    meta: [
      { title: "Stories du club — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Publiez vos stories texte, photo, vidéo ou audio et commentez celles des autres membres du English Club Thierry Togola.",
      },
      { property: "og:title", content: "Stories du club — ECTT" },
      {
        property: "og:description",
        content: "Stories des membres, valables 24h, avec commentaires.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Stories />
    </RequireAuth>
  ),
});

type Story = {
  id: string;
  author_id: string;
  texte: string;
  media_url: string | null;
  created_at: string;
  expires_at: string;
};

function Stories() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [texte, setTexte] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: stories = [] } = useQuery({
    queryKey: ["stories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("*")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Story[];
    },
  });

  const { data: members = [] } = useQuery({
    queryKey: ["members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*");
      if (error) throw error;
      return data as Profile[];
    },
  });

  const authorOf = (id: string) => members.find((m) => m.id === id);

  const publish = useMutation({
    mutationFn: async () => {
      setBusy(true);
      let media: string | null = null;
      if (file) media = await uploadToBucket("stories", perms.userId!, file);
      const { error } = await supabase.from("stories").insert({
        author_id: perms.userId!,
        texte: texte.trim(),
        media_url: media,
        expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTexte("");
      setFile(null);
      qc.invalidateQueries({ queryKey: ["stories"] });
      toast.success("Story publiée pour 24h");
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setBusy(false),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("stories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["stories"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <Sparkles className="size-6 text-primary" /> Stories
      </h1>
      <p className="text-sm text-muted-foreground">
        Chaque membre, bureau ou non, peut publier une story (texte, photo,
        vidéo, audio) visible 24h.
      </p>

      <div className="surface-card space-y-2 p-4">
        <Textarea
          placeholder="Partagez quelque chose avec le club…"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          maxLength={600}
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <Paperclip className="size-4" />
            <Input
              type="file"
              accept="image/*,video/*,audio/*"
              className="h-9 w-auto cursor-pointer text-xs"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <Button
            className="ml-auto"
            disabled={busy || (!texte.trim() && !file)}
            onClick={() => publish.mutate()}
          >
            <Send className="mr-1 size-4" /> Publier
          </Button>
        </div>
      </div>

      <ul className="space-y-3">
        {stories.map((s) => (
          <StoryCard
            key={s.id}
            story={s}
            author={authorOf(s.author_id)}
            members={members}
            canDelete={s.author_id === perms.userId || perms.isPresident}
            onDelete={() => remove.mutate(s.id)}
            userId={perms.userId}
          />
        ))}
        {!stories.length && (
          <p className="text-sm text-muted-foreground">
            Aucune story active pour le moment.
          </p>
        )}
      </ul>
    </div>
  );
}

function StoryMedia({ path }: { path: string }) {
  const { url, isError, isLoading } = useStoryMediaUrl(path);
  if (isLoading)
    return <p className="mt-2 text-xs text-muted-foreground">Chargement du média…</p>;
  if (isError || !url)
    return <p className="mt-2 text-xs text-destructive">Ce média n'est plus disponible.</p>;
  if (isVideo(path))
    return <video src={url} controls className="mt-2 w-full rounded-lg" />;
  if (isAudio(path))
    return <audio src={url} controls className="mt-2 w-full" />;
  return (
    <img
      src={url}
      alt="Média de la story"
      loading="lazy"
      className="mt-2 max-h-96 w-full rounded-lg object-cover"
    />
  );
}

function StoryCard({
  story,
  author,
  members,
  canDelete,
  onDelete,
  userId,
}: {
  story: Story;
  author?: Profile | undefined;
  members: Profile[];
  canDelete: boolean;
  onDelete: () => void;
  userId: string | null;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");

  const { data: comments = [] } = useQuery({
    queryKey: ["story-comments", story.id],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("story_comments")
        .select("*")
        .eq("story_id", story.id)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const comment = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("story_comments").insert({
        story_id: story.id,
        author_id: userId!,
        contenu: text.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["story-comments", story.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <li className="surface-card p-4">
      <div className="flex items-center gap-3">
        <MemberAvatar
          photoUrl={author?.photo_url}
          name={author ? fullName(author) : "Membre"}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {author ? fullName(author) : "Membre"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {new Date(story.created_at).toLocaleString("fr-FR")}
          </p>
        </div>
        {canDelete && (
          <Button variant="ghost" size="icon" aria-label="Supprimer" onClick={onDelete}>
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>

      {story.texte && <p className="mt-2 whitespace-pre-wrap text-sm">{story.texte}</p>}
      {story.media_url && <StoryMedia path={story.media_url} />}

      <Button
        variant="ghost"
        size="sm"
        className="mt-2"
        onClick={() => setOpen((o) => !o)}
      >
        <MessageCircle className="mr-1 size-4" />
        {open ? "Masquer les commentaires" : "Commenter"}
      </Button>

      {open && (
        <div className="mt-2 space-y-2 border-t border-border pt-2">
          {comments.map((c) => {
            const a = members.find((m) => m.id === c.author_id);
            return (
              <div key={c.id} className="flex items-start gap-2">
                <MemberAvatar
                  photoUrl={a?.photo_url}
                  name={a ? fullName(a) : "Membre"}
                  className="size-7"
                />
                <div>
                  <p className="text-xs font-semibold">
                    {a ? fullName(a) : "Membre"}
                  </p>
                  <p className="text-sm">{c.contenu}</p>
                </div>
              </div>
            );
          })}
          {!comments.length && (
            <p className="text-xs text-muted-foreground">Aucun commentaire.</p>
          )}
          <div className="flex gap-2">
            <Input
              placeholder="Votre commentaire…"
              value={text}
              maxLength={300}
              onChange={(e) => setText(e.target.value)}
            />
            <Button
              size="icon"
              aria-label="Envoyer le commentaire"
              disabled={!text.trim()}
              onClick={() => comment.mutate()}
            >
              <Send className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
