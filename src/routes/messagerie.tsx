import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MessagesSquare, Paperclip, Send, X } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { usePermissions, fullName, type Profile } from "@/lib/ectt";
import { useSignedUrl, uploadToBucket, isAudio, isVideo } from "@/lib/media";
import {
  isMessageForChannel,
  type MessageChannel,
  type RealtimeMessage,
} from "@/lib/message-realtime";

export const Route = createFileRoute("/messagerie")({
  head: () => ({
    meta: [
      { title: "Messages — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Envoyez et lisez les messages du club : canal général visible par tous les membres, conversations privées et pièces jointes multimédia.",
      },
      { property: "og:title", content: "Messages — ECTT Club Connect" },
      {
        property: "og:description",
        content:
          "Canal général, conversations privées par destinataire et partage de fichiers multimédia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Messagerie />
    </RequireAuth>
  ),
});

type MessageRow = RealtimeMessage & {
  id: string;
  contenu: string;
  media_url: string | null;
  created_at: string;
};

function Attachment({ path }: { path: string }) {
  const { data: url } = useSignedUrl("messages", path);
  if (!url) return <p className="text-xs text-muted-foreground">Chargement du fichier…</p>;
  if (isVideo(path))
    return <video src={url} controls className="mt-2 w-full rounded-lg" />;
  if (isAudio(path)) return <audio src={url} controls className="mt-2 w-full" />;
  if (/\.(png|jpe?g|webp|gif|avif)$/i.test(path))
    return (
      <img src={url} alt="Pièce jointe" loading="lazy" className="mt-2 w-full rounded-lg" />
    );
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary underline"
    >
      <Paperclip className="size-4" /> Ouvrir le fichier
    </a>
  );
}

function Messagerie() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [channel, setChannel] = useState<MessageChannel>("general");
  const [peer, setPeer] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: members = [] } = useQuery({
    queryKey: ["members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").order("prenom");
      if (error) throw error;
      return data as Profile[];
    },
  });

  const others = members.filter(
    (m) =>
      m.id !== perms.userId && fullName(m).toLowerCase().includes(search.toLowerCase()),
  );

  const departmentId = perms.profile?.department_id ?? null;
  const messageQueryKey = useMemo(
    () => ["messages", channel, peer, perms.userId, departmentId] as const,
    [channel, departmentId, peer, perms.userId],
  );

  const {
    data: messages = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: messageQueryKey,
    enabled:
      !!perms.userId &&
      (channel !== "prive" || !!peer) &&
      (channel !== "pole" || !!departmentId),
    queryFn: async () => {
      if (channel === "prive") {
        const { data, error } = await supabase
          .from("messages")
          .select("*")
          .or(
            `and(sender_id.eq.${perms.userId},recipient_id.eq.${peer}),and(sender_id.eq.${peer},recipient_id.eq.${perms.userId})`,
          )
          .order("created_at", { ascending: true })
          .limit(200);
        if (error) throw error;
        return data as MessageRow[];
      }
      let q = supabase
        .from("messages")
        .select("*")
        .is("recipient_id", null)
        .eq("board_only", channel === "bureau");
      if (channel === "general") q = q.is("department_id", null);
      else if (channel === "pole") q = q.eq("department_id", departmentId!);
      const { data, error } = await q
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data as MessageRow[];
    },
  });

  useEffect(() => {
    const userId = perms.userId;
    if (!userId || (channel === "prive" && !peer) || (channel === "pole" && !departmentId)) {
      return;
    }

    let refreshTimer: number | undefined;
    let subscribedOnce = false;
    const refresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        qc.invalidateQueries({ queryKey: messageQueryKey });
      }, 100);
    };
    const filter =
      channel === "prive"
        ? `recipient_id=eq.${userId}`
        : channel === "pole"
          ? `department_id=eq.${departmentId}`
          : channel === "bureau"
            ? "board_only=eq.true"
            : "department_id=is.null";

    const realtime = supabase
      .channel(`messages-${channel}-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter },
        (payload) => {
          const message = payload.new as RealtimeMessage;
          if (
            isMessageForChannel(message, {
              channel,
              userId,
              peerId: peer,
              departmentId,
            })
          ) {
            refresh();
          }
        },
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (subscribedOnce) refresh();
        subscribedOnce = true;
      });

    return () => {
      window.clearTimeout(refreshTimer);
      supabase.removeChannel(realtime);
    };
  }, [channel, departmentId, peer, perms.userId, qc, messageQueryKey]);

  const send = useMutation({
    mutationFn: async () => {
      let mediaPath: string | null = null;
      if (file) mediaPath = await uploadToBucket("messages", perms.userId!, file);
      const { error } = await supabase.from("messages").insert({
        sender_id: perms.userId!,
        contenu: text.trim(),
        media_url: mediaPath,
        board_only: channel === "bureau",
        recipient_id: channel === "prive" ? peer : null,
        department_id: channel === "pole" ? perms.profile?.department_id ?? null : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: ["messages"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const canPost =
    channel === "bureau"
      ? perms.isBoard
      : channel === "prive"
        ? !!peer
        : channel === "pole"
          ? !!perms.profile?.department_id
          : true;

  const peerProfile = members.find((m) => m.id === peer);

  const tabs: { key: MessageChannel; label: string; show: boolean }[] = [
    { key: "general", label: "Tous les membres", show: true },
    { key: "prive", label: "Privé", show: true },
    { key: "pole", label: "Mon pôle", show: true },
    { key: "bureau", label: "Bureau", show: perms.isBoard },
  ];

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <MessagesSquare className="size-6 text-primary" /> Messages
      </h1>

      <div className="flex flex-wrap gap-2">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <Button
              key={t.key}
              variant={channel === t.key ? "default" : "outline"}
              size="sm"
              onClick={() => setChannel(t.key)}
            >
              {t.label}
            </Button>
          ))}
      </div>

      {channel === "prive" && (
        <div className="space-y-2">
          {peer ? (
            <div className="surface-card flex items-center gap-3 p-3">
              <MemberAvatar
                photoUrl={peerProfile?.photo_url}
                name={peerProfile ? fullName(peerProfile) : "Membre"}
              />
              <p className="flex-1 text-sm font-semibold">
                {peerProfile ? fullName(peerProfile) : "Membre"}
              </p>
              <Button variant="ghost" size="sm" onClick={() => setPeer(null)}>
                Changer
              </Button>
            </div>
          ) : (
            <>
              <Input
                placeholder="Rechercher un membre…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <ul className="max-h-72 space-y-1 overflow-y-auto">
                {others.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      className="surface-card flex w-full items-center gap-3 p-3 text-left"
                      onClick={() => setPeer(m.id)}
                    >
                      <MemberAvatar photoUrl={m.photo_url} name={fullName(m)} />
                      <span className="text-sm font-medium">{fullName(m)}</span>
                    </button>
                  </li>
                ))}
                {!others.length && (
                  <p className="text-sm text-muted-foreground">Aucun membre trouvé.</p>
                )}
              </ul>
            </>
          )}
        </div>
      )}

      {(channel !== "prive" || peer) && (
        <>
          {isLoading && (
            <p className="text-sm text-muted-foreground">Chargement des messages…</p>
          )}
          {isError && (
            <p className="text-sm text-destructive">
              Impossible de charger les messages. Réessayez.
            </p>
          )}
          <ul className="space-y-2">
            {messages.map((m) => {
              const mine = m.sender_id === perms.userId;
              const author = members.find((x) => x.id === m.sender_id);
              return (
                <li
                  key={m.id}
                  className={`surface-card p-3 ${mine ? "ml-8 border-primary/40" : "mr-8"}`}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <MemberAvatar
                      photoUrl={author?.photo_url}
                      name={author ? fullName(author) : "Membre"}
                      className="size-7"
                    />
                    <p className="text-xs font-semibold text-muted-foreground">
                      {mine ? "Vous" : author ? fullName(author) : "Membre"}
                    </p>
                  </div>
                  {m.contenu && <p className="text-sm whitespace-pre-wrap">{m.contenu}</p>}
                  {m.media_url && <Attachment path={m.media_url} />}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(m.created_at).toLocaleString("fr-FR")}
                  </p>
                </li>
              );
            })}
            {!isLoading && !messages.length && (
              <p className="text-sm text-muted-foreground">
                Aucun message ici pour l'instant.
              </p>
            )}
          </ul>
        </>
      )}

      <div className="surface-card space-y-2 p-4">
        <Textarea
          placeholder={
            canPost
              ? "Votre message…"
              : channel === "prive"
                ? "Choisissez un membre pour discuter."
                : channel === "pole"
                  ? "Vous devez appartenir à un pôle pour écrire."
                  : "Canal réservé au bureau."
          }
          value={text}
          disabled={!canPost}
          onChange={(e) => setText(e.target.value)}
        />
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canPost}
            onClick={() => fileRef.current?.click()}
          >
            <Paperclip className="mr-1 size-4" /> Joindre un fichier
          </Button>
          {file && (
            <span className="flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs">
              {file.name}
              <button
                type="button"
                aria-label="Retirer le fichier"
                onClick={() => {
                  setFile(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          <Button
            className="ml-auto"
            onClick={() => send.mutate()}
            disabled={!canPost || send.isPending || (!text.trim() && !file)}
          >
            {send.isPending ? (
              <Loader2 className="mr-1 size-4 animate-spin" />
            ) : (
              <Send className="mr-1 size-4" />
            )}
            Envoyer
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Photos, vidéos, audio et documents jusqu'à 25 Mo.
        </p>
      </div>
    </div>
  );
}
