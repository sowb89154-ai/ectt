import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronDown,
  FileText,
  Hash,
  Loader2,
  LockKeyhole,
  MessagesSquare,
  Reply,
  Paperclip,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { PageHeading } from "@/components/PageHeading";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MemberAvatar } from "@/components/MemberAvatar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { usePermissions, fullName, type Profile } from "@/lib/ectt";
import { useSignedUrl, uploadToBucket, isAudio, isVideo, MAX_ATTACHMENT_SIZE } from "@/lib/media";
import {
  isMessageForChannel,
  messagesToMarkRead,
  type MessageChannel,
  type RealtimeMessage,
} from "@/lib/message-realtime";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/messagerie")({
  head: () => ({
    meta: [
      { title: "Messages — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Discutez en privé ou dans les canaux du club, partagez des fichiers et suivez les messages lus.",
      },
      { property: "og:title", content: "Messages — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Conversations privées, canal général, pôles et bureau en temps réel.",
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
  reply_to_id: string | null;
};

type MessageRead = { message_id: string; user_id: string; created_at: string };

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayKey = (iso: string) => iso.slice(0, 10);
const formatDay = (iso: string) => {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(date.toISOString()) === dayKey(today.toISOString())) return "Aujourd’hui";
  if (dayKey(date.toISOString()) === dayKey(yesterday.toISOString())) return "Hier";
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
};

function Attachment({ path, mine }: { path: string; mine: boolean }) {
  const { data: url } = useSignedUrl("messages", path);
  if (!url) return <p className="mt-2 text-xs opacity-70">Chargement du fichier…</p>;
  if (isVideo(path)) return <video src={url} controls playsInline className="mt-2 max-h-80 w-full rounded-xl" />;
  if (isAudio(path)) return <audio src={url} controls className="mt-2 w-full min-w-0 max-w-full" />;
  if (/\.(png|jpe?g|webp|gif|avif)$/i.test(path)) {
    return <img src={url} alt="Pièce jointe" loading="lazy" className="mt-2 max-h-80 w-full rounded-xl object-cover" />;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "mt-2 flex items-center gap-2 rounded-xl bg-background/10 p-3 text-sm font-medium",
        mine ? "text-primary-foreground" : "text-foreground",
      )}
    >
      <FileText className="size-5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{path.split("/").at(-1) ?? "Document"}</span>
    </a>
  );
}

function AudioPreview({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { const objectUrl = URL.createObjectURL(file); setUrl(objectUrl); return () => URL.revokeObjectURL(objectUrl); }, [file]);
  return url ? <audio aria-label="Aperçu de la note vocale" src={url} controls className="mb-2 h-10 w-full" /> : null;
}

function Messagerie() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [channel, setChannel] = useState<MessageChannel>("general");
  const [peer, setPeer] = useState<string | null>(null);
  const [mobileListOpen, setMobileListOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<MessageRow | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: members = [] } = useQuery({
    queryKey: ["members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").order("prenom");
      if (error) throw error;
      return data as Profile[];
    },
  });

  const { data: privateInbox = [] } = useQuery({
    queryKey: ["private-inbox", perms.userId],
    enabled: !!perms.userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .or(`sender_id.eq.${perms.userId},recipient_id.eq.${perms.userId}`)
        .order("created_at", { ascending: false })
        .limit(400);
      if (error) throw error;
      return data as MessageRow[];
    },
  });

  const privateIds = useMemo(() => privateInbox.map((message) => message.id), [privateInbox]);
  const { data: ownInboxReads = [] } = useQuery({
    queryKey: ["own-inbox-reads", perms.userId, privateIds],
    enabled: !!perms.userId && privateIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_reads")
        .select("message_id")
        .eq("user_id", perms.userId ?? "")
        .in("message_id", privateIds);
      if (error) throw error;
      return data;
    },
  });

  const lastPrivateByPeer = useMemo(() => {
    const result = new Map<string, MessageRow>();
    for (const message of privateInbox) {
      const otherId = message.sender_id === perms.userId ? message.recipient_id : message.sender_id;
      if (otherId && !result.has(otherId)) result.set(otherId, message);
    }
    return result;
  }, [perms.userId, privateInbox]);

  const readInboxIds = useMemo(
    () => new Set(ownInboxReads.map((item) => item.message_id)),
    [ownInboxReads],
  );

  const others = members
    .filter((member) => member.id !== perms.userId && (member.active || lastPrivateByPeer.has(member.id)))
    .filter((member) => fullName(member).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => {
      const dateA = lastPrivateByPeer.get(a.id)?.created_at ?? "";
      const dateB = lastPrivateByPeer.get(b.id)?.created_at ?? "";
      return dateB.localeCompare(dateA) || fullName(a).localeCompare(fullName(b));
    });

  const departmentId = perms.profile?.department_id ?? null;
  const messageQueryKey = useMemo(
    () => ["messages", channel, peer, perms.userId, departmentId] as const,
    [channel, departmentId, peer, perms.userId],
  );
  const readsQueryKey = useMemo(() => ["message-reads", ...messageQueryKey], [messageQueryKey]);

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
      let query;
      if (channel === "prive") {
        query = supabase
          .from("messages")
          .select("*")
          .or(
            `and(sender_id.eq.${perms.userId},recipient_id.eq.${peer}),and(sender_id.eq.${peer},recipient_id.eq.${perms.userId})`,
          );
      } else {
        query = supabase
          .from("messages")
          .select("*")
          .is("recipient_id", null)
          .eq("board_only", channel === "bureau");
        if (channel === "general") query = query.is("department_id", null);
        else if (channel === "pole") query = query.eq("department_id", departmentId ?? "");
      }
      const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return (data as MessageRow[]).reverse();
    },
  });

  const messageIds = useMemo(() => messages.map((message) => message.id), [messages]);
  const { data: messageReads = [] } = useQuery({
    queryKey: readsQueryKey,
    enabled: messageIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_reads")
        .select("message_id,user_id,created_at")
        .in("message_id", messageIds);
      if (error) throw error;
      return data as MessageRead[];
    },
  });

  const reactionsKey = useMemo(() => ["message-reactions", ...messageQueryKey], [messageQueryKey]);
  const { data: reactions = [] } = useQuery({
    queryKey: reactionsKey,
    enabled: messageIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("message_reactions").select("*").in("message_id", messageIds);
      if (error) throw error;
      return data;
    },
  });
  const react = useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      const userId = perms.userId;
      if (!userId) throw new Error("Connectez-vous pour réagir.");
      const existing = reactions.find((item) => item.message_id === messageId && item.user_id === userId);
      const { error } = await supabase.from("message_reactions").upsert({ message_id: messageId, user_id: userId, emoji, active: !(existing?.active && existing.emoji === emoji) });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: reactionsKey }); },
    onError: (error: Error) => toast.error(error.message),
  });
  useEffect(() => {
    if (!messageIds.length) return;
    let timer: number | undefined;
    const refresh = () => { window.clearTimeout(timer); timer = window.setTimeout(() => qc.invalidateQueries({ queryKey: reactionsKey }), 80); };
    let subscribed = false;
    const realtime = supabase.channel(`reactions-${Math.random()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "message_reactions", filter: `message_id=in.(${messageIds.join(",")})` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "message_reactions", filter: `message_id=in.(${messageIds.join(",")})` }, refresh)
      .subscribe((status) => { if (status === "SUBSCRIBED") { if (subscribed) refresh(); subscribed = true; } });
    return () => { window.clearTimeout(timer); supabase.removeChannel(realtime); };
  }, [messageIds, qc, reactionsKey]);

  useEffect(() => {
    const userId = perms.userId;
    if (!userId || (channel === "prive" && !peer) || (channel === "pole" && !departmentId)) return;
    let refreshTimer: number | undefined;
    let subscribedOnce = false;
    const refresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        qc.invalidateQueries({ queryKey: messageQueryKey });
        qc.invalidateQueries({ queryKey: ["private-inbox", userId] });
      }, 80);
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
          if (isMessageForChannel(message, { channel, userId, peerId: peer, departmentId })) refresh();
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

  useEffect(() => {
    if (!perms.userId) return;
    const inboxChannel = supabase
      .channel(`private-inbox-${perms.userId}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `recipient_id=eq.${perms.userId}`,
        },
        () => qc.invalidateQueries({ queryKey: ["private-inbox", perms.userId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(inboxChannel);
    };
  }, [perms.userId, qc]);

  useEffect(() => {
    if (channel !== "prive" || !peer) return;
    const readChannel = supabase
      .channel(`message-reads-${peer}-${perms.userId}-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "message_reads", filter: `user_id=eq.${peer}` },
        () => qc.invalidateQueries({ queryKey: readsQueryKey }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(readChannel);
    };
  }, [channel, peer, perms.userId, qc, readsQueryKey]);

  useEffect(() => {
    const userId = perms.userId;
    if (!userId || !messages.length || (channel === "prive" && !peer) || document.visibilityState !== "visible") return;
    const ids = messagesToMarkRead(messages, userId);
    if (!ids.length) return;
    supabase
      .from("message_reads")
      .upsert(
        ids.map((message_id) => ({ message_id, user_id: userId })),
        { onConflict: "message_id,user_id", ignoreDuplicates: true },
      )
      .then(({ error }) => {
        if (!error) {
          qc.invalidateQueries({ queryKey: readsQueryKey });
          qc.invalidateQueries({ queryKey: ["own-inbox-reads"] });
        }
      });
  }, [channel, messages, peer, perms.userId, qc, readsQueryKey]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    requestAnimationFrame(() => container.scrollTo({ top: container.scrollHeight, behavior: "smooth" }));
  }, [messages.length, channel, peer]);

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    composer.style.height = "auto";
    composer.style.height = `${Math.min(composer.scrollHeight, 128)}px`;
  }, [text]);

  const send = useMutation({
    mutationFn: async () => {
      const userId = perms.userId;
      if (!userId) throw new Error("Connectez-vous pour envoyer un message.");
      if (file && file.size > MAX_ATTACHMENT_SIZE) throw new Error("Le fichier dépasse la limite de 25 Mo.");
      let mediaPath: string | null = null;
      if (file) mediaPath = await uploadToBucket("messages", userId, file);
      const { data, error } = await supabase
        .from("messages")
        .insert({
          sender_id: userId,
          contenu: text.trim(),
          reply_to_id: replyTo?.id ?? null,
          media_url: mediaPath,
          board_only: channel === "bureau",
          recipient_id: channel === "prive" ? peer : null,
          department_id: channel === "pole" ? departmentId : null,
        })
        .select("*")
        .single();
      if (error) throw error;
      return data as MessageRow;
    },
    onSuccess: (message) => {
      setText("");
      setReplyTo(null);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      qc.setQueryData<MessageRow[]>(messageQueryKey, (current = []) =>
        current.some((item) => item.id === message.id) ? current : [...current, message],
      );
      qc.invalidateQueries({ queryKey: ["private-inbox", perms.userId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const submit = () => {
    if (canPost && !send.isPending && (text.trim() || file)) send.mutate();
  };

  const canPost =
    channel === "bureau"
      ? perms.isBoard
      : channel === "prive"
        ? !!peer
        : channel === "pole"
          ? !!departmentId
          : true;

  const peerProfile = members.find((member) => member.id === peer);
  const readMessageIds = useMemo(
    () => new Set(messageReads.filter((item) => item.user_id === peer).map((item) => item.message_id)),
    [messageReads, peer],
  );

  const channels: {
    key: Exclude<MessageChannel, "prive">;
    label: string;
    description: string;
    icon: typeof Hash;
    show: boolean;
  }[] = [
    { key: "general", label: "Tous les membres", description: "Le salon de tout le club", icon: Hash, show: true },
    { key: "pole", label: "Mon pôle", description: perms.dept ?? "Aucun pôle attribué", icon: Users, show: true },
    { key: "bureau", label: "Bureau", description: "Canal privé du bureau", icon: LockKeyhole, show: perms.isBoard },
  ];

  const openChannel = (next: MessageChannel, peerId: string | null = null) => {
    setReplyTo(null);
    setChannel(next);
    setPeer(peerId);
    setMobileListOpen(false);
    setText("");
    setFile(null);
  };

  const conversationOpen = channel !== "prive" || !!peer;
  const conversationTitle =
    channel === "prive"
      ? peerProfile
        ? fullName(peerProfile)
        : "Membre"
      : channels.find((item) => item.key === channel)?.label ?? "Discussion";
  const conversationSubtitle =
    channel === "prive"
      ? peerProfile?.active
        ? "Membre actif"
        : "Ancienne conversation"
      : channel === "general"
        ? `${members.filter((member) => member.active).length} membres actifs`
        : channels.find((item) => item.key === channel)?.description;

  return (
    <div className="h-[100dvh] min-h-0 md:h-auto md:space-y-4">
      <div className="hidden md:block">
        <PageHeading title="Messages" icon={MessagesSquare} />
      </div>

      <div className="grid h-full min-h-0 grid-rows-[minmax(0,1fr)] overflow-hidden bg-card md:surface-card md:h-[calc(100dvh-15rem)] md:min-h-[480px] md:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside
          className={cn(
            "min-h-0 flex-col border-r border-border bg-card",
            mobileListOpen ? "flex" : "hidden",
            "md:flex",
          )}
        >
          <div className="shrink-0 border-b border-border pt-[env(safe-area-inset-top)] md:pt-0">
            <div className="flex h-16 items-center gap-3 px-4 md:hidden">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <MessagesSquare className="size-5" />
              </span>
              <div>
                <h1 className="font-display text-xl font-semibold leading-tight">Messages</h1>
                <p className="text-xs text-muted-foreground">Discussions du club</p>
              </div>
            </div>
            <div className="relative m-3 mt-1 md:mt-3">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher une discussion…"
                aria-label="Rechercher une discussion"
                className="h-11 rounded-full border-0 bg-muted pl-10 focus-visible:ring-1"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!search && (
              <>
                <p className="px-4 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Canaux</p>
                {channels.filter((item) => item.show).map((item) => (
                  <Button variant="ghost"
                    type="button"
                    key={item.key}
                    onClick={() => openChannel(item.key)}
                    className={cn(
                      "h-auto justify-start whitespace-normal rounded-none flex w-full items-center gap-3 border-l-4 border-transparent px-4 py-3 text-left hover:bg-muted/60",
                      channel === item.key && "border-primary bg-accent/70",
                    )}
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      <item.icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{item.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
                    </span>
                  </Button>
                ))}
              </>
            )}
            <p className="px-4 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Messages privés
            </p>
            {others.map((member) => {
              const last = lastPrivateByPeer.get(member.id);
              const unread = privateInbox.filter(
                (message) =>
                  message.sender_id === member.id &&
                  message.recipient_id === perms.userId &&
                  !readInboxIds.has(message.id),
              ).length;
              return (
                <Button variant="ghost"
                  type="button"
                  key={member.id}
                  onClick={() => openChannel("prive", member.id)}
                  className={cn(
                    "h-auto justify-start whitespace-normal rounded-none flex w-full items-center gap-3 border-l-4 border-transparent px-4 py-3 text-left hover:bg-muted/60",
                    channel === "prive" && peer === member.id && "border-primary bg-accent/70",
                  )}
                >
                  <MemberAvatar photoUrl={member.photo_url} name={fullName(member)} className="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{fullName(member)}</span>
                      {last && <span className="shrink-0 text-[11px] text-muted-foreground">{formatTime(last.created_at)}</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                        {last
                          ? `${last.sender_id === perms.userId ? "Vous : " : ""}${last.contenu || "Pièce jointe"}`
                          : "Démarrer une conversation"}
                      </span>
                      {unread > 0 && (
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                          {unread > 9 ? "9+" : unread}
                        </span>
                      )}
                    </span>
                  </span>
                </Button>
              );
            })}
            {!others.length && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Aucun membre trouvé.</p>}
          </div>
        </aside>

        <section
          className={cn(
            "min-h-0 min-w-0 flex-col bg-chat-canvas",
            !mobileListOpen && conversationOpen ? "flex" : "hidden",
            "md:flex",
          )}
          aria-label={`Conversation ${conversationTitle}`}
        >
          <header className="flex min-h-16 shrink-0 items-center gap-2 border-b border-border bg-card px-2 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] shadow-sm sm:px-3 md:pt-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Retour aux discussions"
              className="md:hidden"
              onClick={() => setMobileListOpen(true)}
            >
              <ArrowLeft className="size-5" />
            </Button>
            {channel === "prive" ? (
              <MemberAvatar
                photoUrl={peerProfile?.photo_url}
                name={peerProfile ? fullName(peerProfile) : "Membre"}
                className="size-10"
              />
            ) : (
              <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                {channel === "general" ? <Hash className="size-5" /> : channel === "pole" ? <Users className="size-5" /> : <LockKeyhole className="size-5" />}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{conversationTitle}</p>
              <p className="truncate text-xs text-muted-foreground">{conversationSubtitle}</p>
            </div>
          </header>

          <div ref={scrollRef} className="chat-pattern min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3 sm:px-6 sm:py-4">
            {isLoading && (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" /> Chargement des messages…
              </div>
            )}
            {isError && <p className="rounded-xl bg-card p-4 text-center text-sm text-destructive">Impossible de charger les messages. Réessayez.</p>}
            {!isLoading && !messages.length && (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <span className="mb-4 flex size-16 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <MessagesSquare className="size-7" />
                </span>
                <p className="font-semibold">La conversation commence ici</p>
                <p className="mt-1 text-sm text-muted-foreground">Envoyez le premier message à {conversationTitle}.</p>
              </div>
            )}
            <div className="mx-auto max-w-3xl">
              {messages.map((message, index) => {
                const mine = message.sender_id === perms.userId;
                const author = members.find((member) => member.id === message.sender_id);
                const previous = messages[index - 1];
                const newDay = !previous || dayKey(previous.created_at) !== dayKey(message.created_at);
                const isRead = channel === "prive" && readMessageIds.has(message.id);
                const messageReactions = reactions.filter((item) => item.message_id === message.id && item.active);
                return (
                  <div key={message.id}>
                    {newDay && (
                      <div className="my-5 flex justify-center">
                        <span className="rounded-full bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">
                          {formatDay(message.created_at)}
                        </span>
                      </div>
                    )}
                    <div className={cn("mb-1 flex items-end gap-1.5", mine ? "justify-end" : "justify-start")}>
                      {!mine && channel !== "prive" && (
                        <MemberAvatar
                          photoUrl={author?.photo_url}
                          name={author ? fullName(author) : "Membre"}
                          className="mb-1 size-7"
                        />
                      )}
                      <div
                        className={cn(
                          "max-w-[88%] rounded-lg px-3 py-1.5 shadow-sm sm:max-w-[75%]",
                          mine
                            ? "rounded-br-none bg-chat-outgoing text-chat-outgoing-foreground"
                            : "rounded-bl-none border border-border/60 bg-card text-card-foreground",
                        )}
                      >
                        {!mine && channel !== "prive" && (
                          <p className="mb-1 text-xs font-semibold text-primary">{author ? fullName(author) : "Membre"}</p>
                        )}
                        {message.reply_to_id && (() => {
                          const original = messages.find((item) => item.id === message.reply_to_id);
                          return <div className="mb-2 border-l-2 border-current bg-background/10 px-2 py-1 text-xs opacity-80"><span className="block font-semibold">En réponse</span><span className="line-clamp-2 break-words">{original?.contenu || (original?.media_url ? "Pièce jointe" : "Message antérieur")}</span></div>;
                        })()}
                        {message.contenu && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.contenu}</p>}
                        {message.media_url && <Attachment path={message.media_url} mine={mine} />}
                        {messageReactions.length > 0 && (
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {["👍", "❤️", "😂", "😮", "😢", "🙏"].map((emoji) => {
                              const items = messageReactions.filter((item) => item.emoji === emoji);
                              return items.length ? <Button key={emoji} variant="ghost" size="sm" className="h-6 rounded-full bg-background/15 px-1.5 text-[11px] text-inherit" aria-label={`Réaction ${emoji}`} aria-pressed={items.some((item) => item.user_id === perms.userId)} disabled={react.isPending} onClick={() => react.mutate({ messageId: message.id, emoji })}>{emoji} {items.length}</Button> : null;
                            })}
                          </div>
                        )}
                        <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] opacity-75">
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-7 text-inherit" aria-label="Actions du message" title="Répondre ou réagir"><ChevronDown className="size-4" /></Button>
                            </PopoverTrigger>
                            <PopoverContent align={mine ? "end" : "start"} className="w-auto p-2">
                              <Button variant="ghost" size="sm" className="mb-1 w-full justify-start" onClick={() => setReplyTo(message)}><Reply className="size-4" />Répondre</Button>
                              <div className="flex gap-0.5">
                                {["👍", "❤️", "😂", "😮", "😢", "🙏"].map((emoji) => <Button key={emoji} variant="ghost" size="icon" className="size-9" aria-label={`Choisir ${emoji}`} disabled={react.isPending} onClick={() => react.mutate({ messageId: message.id, emoji })}>{emoji}</Button>)}
                              </div>
                            </PopoverContent>
                          </Popover>
                          <span>{formatTime(message.created_at)}</span>
                          {mine &&
                            (isRead ? (
                              <CheckCheck className="size-3.5 text-gold opacity-100" aria-label="Lu" />
                            ) : (
                              <Check className="size-3.5" aria-label="Envoyé" />
                            ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="shrink-0 border-t border-border bg-card p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:p-3 md:pb-3">
            {replyTo && <div className="mb-2 flex items-center gap-2 border-l-2 border-primary bg-muted px-3 py-2 text-xs"><Reply className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{replyTo.contenu || "Pièce jointe"}</span><Button variant="ghost" size="icon" aria-label="Annuler la réponse" onClick={() => setReplyTo(null)}><X /></Button></div>}
            {file && (
              <div className="mb-2 flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-xs">
                <Paperclip className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <span className="text-muted-foreground">{Math.ceil(file.size / 1024)} Ko</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Retirer le fichier"
                  onClick={() => {
                    setFile(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                >
                  <X className="size-4" />
                </Button>
              </div>
            )}
            {file && isAudio(file.name) && <AudioPreview file={file} />}
            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <div className="flex min-h-11 min-w-0 flex-1 items-end rounded-[22px] bg-muted px-1 py-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-10 shrink-0 rounded-full"
                  aria-label="Joindre un fichier"
                  disabled={!canPost || send.isPending}
                  onClick={() => fileRef.current?.click()}
                >
                  <Paperclip className="size-5" />
                </Button>
                <Textarea
                  ref={composerRef}
                  placeholder={
                    canPost
                      ? "Message"
                      : channel === "prive"
                        ? "Choisissez un membre pour discuter."
                        : channel === "pole"
                          ? "Vous devez appartenir à un pôle pour écrire."
                          : "Canal réservé au bureau."
                  }
                  value={text}
                  disabled={!canPost || send.isPending}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      submit();
                    }
                  }}
                  rows={1}
                  maxLength={4000}
                  enterKeyHint="send"
                  aria-label="Votre message"
                  className="max-h-32 min-h-10 min-w-0 flex-1 resize-none self-center overflow-y-auto border-0 bg-transparent px-1 py-2 leading-6 shadow-none focus-visible:ring-0"
                />
              </div>
              {!text.trim() && !file ? (
                <VoiceRecorder key={`${channel}-${peer}`} disabled={!canPost || send.isPending} onRecorded={setFile} />
              ) : (
                <Button
                  size="icon"
                  className="size-11 shrink-0 rounded-full"
                  aria-label="Envoyer le message"
                  onClick={submit}
                  disabled={!canPost || send.isPending}
                >
                  {send.isPending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}
                </Button>
              )}
            </div>

          </div>
        </section>
      </div>
    </div>
  );
}
