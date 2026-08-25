import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessagesSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { usePermissions, fullName, type Profile } from "@/lib/ectt";

export const Route = createFileRoute("/messagerie")({
  head: () => ({
    meta: [
      { title: "Messagerie interne — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Messages privés entre membres, échanges par pôle et canal du bureau du English Club Thierry Togola.",
      },
      { property: "og:title", content: "Messagerie interne — ECTT" },
      {
        property: "og:description",
        content: "Messages privés, discussions par pôle et canal du bureau.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Messagerie />
    </RequireAuth>
  ),
});

type Channel = "prive" | "pole" | "bureau";

function Messagerie() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [channel, setChannel] = useState<Channel>("prive");
  const [peer, setPeer] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");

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
      m.id !== perms.userId &&
      fullName(m).toLowerCase().includes(search.toLowerCase()),
  );

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", channel, peer, perms.userId],
    enabled: !!perms.userId && (channel !== "prive" || !!peer),
    queryFn: async () => {
      if (channel === "prive") {
        const { data, error } = await supabase
          .from("messages")
          .select("*")
          .or(
            `and(sender_id.eq.${perms.userId},recipient_id.eq.${peer}),and(sender_id.eq.${peer},recipient_id.eq.${perms.userId})`,
          )
          .order("created_at", { ascending: true })
          .limit(100);
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .is("recipient_id", null)
        .eq("board_only", channel === "bureau")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("messages").insert({
        sender_id: perms.userId!,
        contenu: text.trim(),
        board_only: channel === "bureau",
        recipient_id: channel === "prive" ? peer : null,
        department_id:
          channel === "pole" ? perms.profile?.department_id ?? null : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["messages"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const canPost =
    channel === "bureau"
      ? perms.isBoard
      : channel === "prive"
        ? !!peer
        : !!perms.profile?.department_id;

  const peerProfile = members.find((m) => m.id === peer);

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <MessagesSquare className="size-6 text-primary" /> Messagerie
      </h1>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={channel === "prive" ? "default" : "outline"}
          size="sm"
          onClick={() => setChannel("prive")}
        >
          Privé
        </Button>
        <Button
          variant={channel === "pole" ? "default" : "outline"}
          size="sm"
          onClick={() => setChannel("pole")}
        >
          Mon pôle
        </Button>
        {perms.isBoard && (
          <Button
            variant={channel === "bureau" ? "default" : "outline"}
            size="sm"
            onClick={() => setChannel("bureau")}
          >
            Bureau
          </Button>
        )}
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
        <ul className="space-y-2">
          {messages.map((m) => {
            const mine = m.sender_id === perms.userId;
            const author = members.find((x) => x.id === m.sender_id);
            return (
              <li
                key={m.id}
                className={`surface-card p-3 ${mine ? "ml-8 border-primary/40" : "mr-8"}`}
              >
                {channel !== "prive" && (
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">
                    {author ? fullName(author) : "Membre"}
                  </p>
                )}
                <p className="text-sm">{m.contenu}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {new Date(m.created_at).toLocaleString("fr-FR")}
                </p>
              </li>
            );
          })}
          {!messages.length && (
            <p className="text-sm text-muted-foreground">Aucun message ici.</p>
          )}
        </ul>
      )}

      <div className="surface-card space-y-2 p-4">
        <Textarea
          placeholder={
            canPost
              ? "Votre message…"
              : channel === "prive"
                ? "Choisissez un membre pour discuter."
                : "Vous devez appartenir à un pôle pour écrire."
          }
          value={text}
          disabled={!canPost}
          onChange={(e) => setText(e.target.value)}
        />
        <Button onClick={() => send.mutate()} disabled={!canPost || !text.trim()}>
          <Send className="mr-1 size-4" /> Envoyer
        </Button>
      </div>
    </div>
  );
}
