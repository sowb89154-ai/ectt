import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  Pause,
  Play,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { usePermissions, fullName, type Profile } from "@/lib/ectt";
import {
  uploadToBucket,
  useStoryMediaUrl,
  isVideo,
  isAudio,
  MAX_ATTACHMENT_SIZE,
} from "@/lib/media";

export const Route = createFileRoute("/stories")({
  head: () => ({
    meta: [
      { title: "Stories du club — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Publiez et regardez les stories photo, vidéo, audio ou texte des membres du English Club Thierry Togola.",
      },
      { property: "og:title", content: "Stories du club — ECTT" },
      {
        property: "og:description",
        content: "Un lecteur immersif pour les stories du club, avec vues et commentaires.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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

type StoryView = {
  story_id: string;
  viewer_id: string;
  created_at: string;
};

type StoryGroup = { authorId: string; stories: Story[] };

const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function Stories() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [texte, setTexte] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);

  const { data: stories = [] } = useQuery({
    queryKey: ["stories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("*")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true });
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

  const storyIds = useMemo(() => stories.map((story) => story.id), [stories]);
  const { data: commentCounts = [] } = useQuery({
    queryKey: ["story-comment-counts", storyIds],
    enabled: storyIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("story_comments")
        .select("story_id")
        .in("story_id", storyIds);
      if (error) throw error;
      return data;
    },
  });

  const groups = useMemo<StoryGroup[]>(() => {
    const byAuthor = new Map<string, Story[]>();
    for (const story of stories) {
      byAuthor.set(story.author_id, [...(byAuthor.get(story.author_id) ?? []), story]);
    }
    return [...byAuthor.entries()]
      .map(([authorId, authorStories]) => ({ authorId, stories: authorStories }))
      .sort((a, b) => {
        if (a.authorId === perms.userId) return -1;
        if (b.authorId === perms.userId) return 1;
        return (b.stories.at(-1)?.created_at ?? "").localeCompare(
          a.stories.at(-1)?.created_at ?? "",
        );
      });
  }, [perms.userId, stories]);

  const publish = useMutation({
    mutationFn: async () => {
      const userId = perms.userId;
      if (!userId) throw new Error("Connectez-vous pour publier.");
      if (file && file.size > MAX_ATTACHMENT_SIZE) {
        throw new Error("Le média dépasse la limite de 25 Mo.");
      }
      let media: string | null = null;
      if (file) media = await uploadToBucket("stories", userId, file);
      const { error } = await supabase.from("stories").insert({
        author_id: userId,
        texte: texte.trim(),
        media_url: media,
        expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTexte("");
      setFile(null);
      setCreateOpen(false);
      qc.invalidateQueries({ queryKey: ["stories"] });
      toast.success("Votre story est visible pendant 24 h");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("stories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      setActiveStoryId(null);
      qc.invalidateQueries({ queryKey: ["stories"] });
      toast.success("Story supprimée");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Sparkles className="size-6 text-gold" /> Stories
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Les moments du club, pendant 24 h.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="rounded-full">
          <Plus className="size-4" /> Créer
        </Button>
      </div>

      <section aria-label="Stories à regarder" className="surface-card overflow-hidden py-5">
        <div className="flex gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Button variant="ghost"
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-auto whitespace-normal flex w-[76px] shrink-0 flex-col items-center gap-2"
          >
            <span className="relative">
              <MemberAvatar
                photoUrl={perms.profile?.photo_url}
                name={perms.profile ? fullName(perms.profile) : "Vous"}
                className="size-16 border-2 border-border"
              />
              <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground">
                <Plus className="size-4" />
              </span>
            </span>
            <span className="text-xs font-medium">Votre story</span>
          </Button>

          {groups.map((group) => {
            const author = members.find((member) => member.id === group.authorId);
            const first = group.stories[0];
            return (
              <Button variant="ghost"
                type="button"
                key={group.authorId}
                onClick={() => first && setActiveStoryId(first.id)}
                className="group h-auto whitespace-normal flex w-[76px] shrink-0 flex-col items-center gap-2"
                aria-label={`Voir les stories de ${author ? fullName(author) : "ce membre"}`}
              >
                <span className="rounded-full bg-gradient-to-br from-gold via-primary to-accent p-[3px] transition-transform group-hover:scale-105">
                  <span className="block rounded-full border-[3px] border-card">
                    <MemberAvatar
                      photoUrl={author?.photo_url}
                      name={author ? fullName(author) : "Membre"}
                      className="size-[54px]"
                    />
                  </span>
                </span>
                <span className="w-full truncate text-center text-xs font-medium">
                  {group.authorId === perms.userId
                    ? "Mes stories"
                    : author
                      ? fullName(author)
                      : "Membre"}
                </span>
              </Button>
            );
          })}
        </div>
        {!groups.length && (
          <div className="px-6 pb-4 pt-5 text-center">
            <ImageIcon className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="font-medium">Soyez la première personne à partager un moment.</p>
            <p className="mt-1 text-sm text-muted-foreground">Texte, photo, vidéo ou audio.</p>
          </div>
        )}
      </section>

      {groups.length > 0 && (
        <section className="space-y-3" aria-label="Mises à jour récentes">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Mises à jour récentes
          </h2>
          <div className="surface-card divide-y divide-border overflow-hidden">
            {groups.map((group) => {
              const author = members.find((member) => member.id === group.authorId);
              const latest = group.stories.at(-1);
              if (!latest) return null;
              const count = commentCounts.filter((comment) =>
                group.stories.some((story) => story.id === comment.story_id),
              ).length;
              return (
                <Button variant="ghost"
                  type="button"
                  key={group.authorId}
                  onClick={() => {
                    const first = group.stories[0];
                    if (first) setActiveStoryId(first.id);
                  }}
                  className="h-auto justify-start whitespace-normal flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-muted/60"
                >
                  <MemberAvatar
                    photoUrl={author?.photo_url}
                    name={author ? fullName(author) : "Membre"}
                    className="size-12"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {author ? fullName(author) : "Membre"}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                      {latest.texte || (latest.media_url ? "Un média à découvrir" : "Nouvelle story")}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
                    <span>{timeLabel(latest.created_at)}</span>
                    <span className="flex items-center gap-1">
                      <MessageCircle className="size-3.5" /> {count}
                    </span>
                  </span>
                </Button>
              );
            })}
          </div>
        </section>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="rounded-2xl">
          <DialogTitle>Créer une story</DialogTitle>
          <DialogDescription>
            Partagez un texte ou un média avec les membres actifs du club.
          </DialogDescription>
          <Textarea
            autoFocus
            placeholder="Quoi de neuf au club ?"
            value={texte}
            onChange={(event) => setTexte(event.target.value)}
            maxLength={600}
            className="min-h-32 resize-none border-0 bg-muted text-lg focus-visible:ring-0"
          />
          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-input px-4 text-sm font-medium hover:bg-muted">
              <Plus className="size-4" /> Ajouter un média
              <input
                type="file"
                accept="image/*,video/*,audio/*"
                className="hidden"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
            <span className="text-xs text-muted-foreground">25 Mo max.</span>
          </div>
          {file && (
            <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm">
              <ImageIcon className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <Button variant="ghost" size="icon" aria-label="Retirer le média" onClick={() => setFile(null)}>
                <X className="size-4" />
              </Button>
            </div>
          )}
          <Button
            className="h-12 rounded-full"
            disabled={publish.isPending || (!texte.trim() && !file)}
            onClick={() => publish.mutate()}
          >
            <Send className="size-4" />
            {publish.isPending ? "Publication…" : "Partager maintenant"}
          </Button>
        </DialogContent>
      </Dialog>

      {activeStoryId && perms.userId && (
        <StoryViewer
          key={activeStoryId}
          initialStoryId={activeStoryId}
          stories={groups.flatMap((group) => group.stories)}
          members={members}
          userId={perms.userId}
          canModerate={perms.isPresident}
          onClose={() => setActiveStoryId(null)}
          onDelete={(id) => remove.mutate(id)}
          deleting={remove.isPending}
        />
      )}
    </div>
  );
}

function StoryMedia({ path, immersive = false, paused = false, onReady, onProgress, onEnded }: { path: string; immersive?: boolean; paused?: boolean; onReady?: () => void; onProgress?: (value: number) => void; onEnded?: () => void }) {
  const { url, isError, isLoading } = useStoryMediaUrl(path);
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;
    if (paused) media.pause();
    else media.play().catch(() => {});
  }, [paused, url]);
  const updateProgress = () => {
    const media = mediaRef.current;
    if (media && Number.isFinite(media.duration) && media.duration > 0) onProgress?.(media.currentTime / media.duration * 100);
  };
  if (isLoading) {
    return (
      <div className="flex min-h-56 items-center justify-center text-sm text-story-viewer-foreground/70">
        Chargement du média…
      </div>
    );
  }
  if (isError || !url) return <p className="p-6 text-center text-sm">Ce média n’est plus disponible.</p>;
  if (isVideo(path)) {
    return <video ref={(node) => { mediaRef.current = node; }} src={url} controls playsInline onTimeUpdate={updateProgress} onEnded={onEnded} className="max-h-full w-full object-contain" />;
  }
  if (isAudio(path)) {
    return (
      <div className="story-text-gradient flex min-h-72 w-full items-center justify-center p-8">
        <audio ref={(node) => { mediaRef.current = node; }} src={url} controls onTimeUpdate={updateProgress} onEnded={onEnded} className="w-full" />
      </div>
    );
  }
  return (
    <img
      src={url}
      onLoad={onReady}
      alt="Média de la story"
      className={immersive ? "max-h-full w-full object-contain" : "w-full rounded-xl object-cover"}
    />
  );
}

function StoryViewer({
  initialStoryId,
  stories,
  members,
  userId,
  canModerate,
  onClose,
  onDelete,
  deleting,
}: {
  initialStoryId: string;
  stories: Story[];
  members: Profile[];
  userId: string;
  canModerate: boolean;
  onClose: () => void;
  onDelete: (id: string) => void;
  deleting: boolean;
}) {
  const qc = useQueryClient();
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(0, stories.findIndex((story) => story.id === initialStoryId)),
  );
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const progressRef = useRef(0);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const activeStory = stories[activeIndex];
  const storyId = activeStory?.id;
  const author = members.find((member) => member.id === activeStory?.author_id);
  const authorStories = stories.filter((story) => story.author_id === activeStory?.author_id);
  const authorIndex = authorStories.findIndex((story) => story.id === storyId);

  const { data: comments = [] } = useQuery({
    queryKey: ["story-comments", storyId],
    enabled: !!storyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("story_comments")
        .select("*")
        .eq("story_id", storyId ?? "")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const { data: views = [] } = useQuery({
    queryKey: ["story-views", storyId],
    enabled: !!storyId && activeStory?.author_id === userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("story_views")
        .select("story_id,viewer_id,created_at")
        .eq("story_id", storyId ?? "");
      if (error) throw error;
      return data as StoryView[];
    },
  });

  useEffect(() => {
    if (!storyId || !activeStory || activeStory.author_id === userId) return;
    supabase
      .from("story_views")
      .upsert(
        { story_id: storyId, viewer_id: userId },
        { onConflict: "story_id,viewer_id", ignoreDuplicates: true },
      )
      .then(({ error }) => {
        if (error) console.warn("Vue de story non enregistrée", error.message);
      });
  }, [activeStory, storyId, userId]);

  useEffect(() => {
    if (!storyId || activeStory?.author_id !== userId) return;
    const channel = supabase.channel(`story-views-${storyId}-${Math.random()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "story_views", filter: `story_id=eq.${storyId}` }, () => { qc.invalidateQueries({ queryKey: ["story-views", storyId] }); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [storyId, activeStory?.author_id, userId, qc]);

  useEffect(() => {
    if (!storyId) return;
    const channel = supabase
      .channel(`story-comments-${storyId}-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "story_comments", filter: `story_id=eq.${storyId}` },
        () => {
          qc.invalidateQueries({ queryKey: ["story-comments", storyId] });
          qc.invalidateQueries({ queryKey: ["story-comment-counts"] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc, storyId]);

  useEffect(() => { progressRef.current = 0; setProgress(0); setMediaReady(false); }, [storyId]);
  useEffect(() => {
    const path = activeStory?.media_url;
    if (!storyId || commentsOpen || paused || (path && (isVideo(path) || isAudio(path) || !mediaReady))) return;
    const timer = window.setInterval(() => {
      progressRef.current += 2;
      setProgress(progressRef.current);
      if (progressRef.current >= 100) {
        window.clearInterval(timer);
        if (activeIndex < stories.length - 1) setActiveIndex((index) => index + 1);
        else closeRef.current();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [activeIndex, commentsOpen, paused, mediaReady, activeStory?.media_url, stories.length, storyId]);

  const comment = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("story_comments").insert({
        story_id: storyId ?? "",
        author_id: userId,
        contenu: commentText.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setCommentText("");
      setCommentsOpen(true);
      qc.invalidateQueries({ queryKey: ["story-comments", storyId] });
      qc.invalidateQueries({ queryKey: ["story-comment-counts"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!activeStory) return null;

  const goPrevious = () => {
    if (activeIndex > 0) setActiveIndex((index) => index - 1);
  };
  const goNext = () => {
    if (activeIndex < stories.length - 1) setActiveIndex((index) => index + 1);
    else onClose();
  };
  const canDelete = activeStory.author_id === userId || canModerate;
  const viewCount = new Set(views.map((view) => view.viewer_id)).size;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="inset-0 left-0 top-0 flex h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-story-viewer p-0 text-story-viewer-foreground sm:left-1/2 sm:top-1/2 sm:h-[92dvh] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl [&>button]:hidden"
        onKeyDown={(event) => {
          if (event.target instanceof HTMLInputElement) return;
          if (event.key === "ArrowLeft") goPrevious();
          if (event.key === "ArrowRight") goNext();
        }}
      >
        <DialogTitle className="sr-only">Story de {author ? fullName(author) : "membre"}</DialogTitle>
        <DialogDescription className="sr-only">
          Utilisez les flèches ou les boutons latéraux pour passer d’une story à l’autre.
        </DialogDescription>

        <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-story-viewer via-story-viewer/70 to-transparent px-3 pb-8 pt-[calc(.75rem+env(safe-area-inset-top))]">
          <div className="flex gap-1">
            {authorStories.map((story, index) => (
              <span key={story.id} className="h-1 flex-1 overflow-hidden rounded-full bg-story-viewer-foreground/25">
                <span
                  className="block h-full bg-story-viewer-foreground transition-[width]"
                  style={{ width: `${index < authorIndex ? 100 : index === authorIndex ? progress : 0}%` }}
                />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <MemberAvatar
              photoUrl={author?.photo_url}
              name={author ? fullName(author) : "Membre"}
              className="size-10 border border-story-viewer-foreground/30"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{author ? fullName(author) : "Membre"}</p>
              <p className="text-xs text-story-viewer-foreground/70">{timeLabel(activeStory.created_at)}</p>
            </div>
            <Button variant="ghost" size="icon" aria-label={paused ? "Reprendre la story" : "Mettre la story en pause"} onClick={() => setPaused((value) => !value)} className="text-story-viewer-foreground hover:bg-story-viewer-foreground/10 hover:text-story-viewer-foreground">{paused ? <Play /> : <Pause />}</Button>
            {canDelete && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Supprimer cette story"
                    className="text-story-viewer-foreground hover:bg-story-viewer-foreground/10 hover:text-story-viewer-foreground"
                  >
                    <Trash2 className="size-5" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Supprimer cette story ?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Elle et ses commentaires seront définitivement retirés.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction disabled={deleting} onClick={() => onDelete(activeStory.id)}>
                      Supprimer
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Fermer les stories"
              onClick={onClose}
              className="text-story-viewer-foreground hover:bg-story-viewer-foreground/10 hover:text-story-viewer-foreground"
            >
              <X className="size-6" />
            </Button>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          {activeStory.media_url ? (
            <StoryMedia key={storyId} path={activeStory.media_url} immersive paused={paused || commentsOpen} onReady={() => setMediaReady(true)} onProgress={setProgress} onEnded={goNext} />
          ) : (
            <div className="story-text-gradient flex h-full w-full items-center justify-center p-10">
              <p className="max-w-sm whitespace-pre-wrap text-center font-display text-2xl font-semibold leading-relaxed">
                {activeStory.texte}
              </p>
            </div>
          )}
          {activeStory.media_url && activeStory.texte && (
            <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-story-viewer to-transparent px-6 pb-8 pt-16 text-center text-lg font-medium">
              {activeStory.texte}
            </p>
          )}
          <Button variant="ghost"
            type="button"
            aria-label="Story précédente"
            onClick={goPrevious}
            disabled={activeIndex === 0}
            className="h-auto rounded-none absolute inset-y-24 left-0 z-10 w-1/4 cursor-w-resize disabled:cursor-default sm:w-16"
          >
            <ChevronLeft className="mx-auto hidden size-8 opacity-70 sm:block" />
          </Button>
          <Button variant="ghost"
            type="button"
            aria-label="Story suivante"
            onClick={goNext}
            className="h-auto rounded-none absolute inset-y-24 right-0 z-10 w-1/4 cursor-e-resize sm:w-16"
          >
            <ChevronRight className="mx-auto hidden size-8 opacity-70 sm:block" />
          </Button>
        </div>

        {commentsOpen && (
          <div className="max-h-[38dvh] space-y-3 overflow-y-auto border-t border-story-viewer-foreground/15 bg-story-viewer px-4 py-4">
            {comments.map((item) => {
              const commentAuthor = members.find((member) => member.id === item.author_id);
              return (
                <div key={item.id} className="flex items-start gap-2">
                  <MemberAvatar
                    photoUrl={commentAuthor?.photo_url}
                    name={commentAuthor ? fullName(commentAuthor) : "Membre"}
                    className="size-8"
                  />
                  <div className="rounded-2xl rounded-tl-sm bg-story-viewer-foreground/10 px-3 py-2">
                    <p className="text-xs font-semibold">{commentAuthor ? fullName(commentAuthor) : "Membre"}</p>
                    <p className="mt-0.5 text-sm">{item.contenu}</p>
                  </div>
                </div>
              );
            })}
            {!comments.length && <p className="py-3 text-center text-sm text-story-viewer-foreground/60">Aucun commentaire pour le moment.</p>}
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-story-viewer-foreground/15 bg-story-viewer px-3 py-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]">
          <Button
            variant="ghost"
            size="icon"
            aria-label={commentsOpen ? "Masquer les commentaires" : "Voir les commentaires"}
            onClick={() => setCommentsOpen((open) => !open)}
            className="shrink-0 text-story-viewer-foreground hover:bg-story-viewer-foreground/10 hover:text-story-viewer-foreground"
          >
            <MessageCircle className="size-5" />
          </Button>
          {activeStory.author_id === userId && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-story-viewer-foreground/70">
              <Eye className="size-4" /> {viewCount}
            </span>
          )}
          <Input
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
            onFocus={() => setCommentsOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing && !comment.isPending && commentText.trim()) comment.mutate();
            }}
            maxLength={300}
            placeholder="Répondre à cette story…"
            className="h-11 rounded-full border-story-viewer-foreground/20 bg-story-viewer-foreground/10 text-story-viewer-foreground placeholder:text-story-viewer-foreground/50"
          />
          <Button
            size="icon"
            aria-label="Envoyer le commentaire"
            disabled={!commentText.trim() || comment.isPending}
            onClick={() => comment.mutate()}
            className="size-11 shrink-0 rounded-full"
          >
            <Send className="size-5" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
