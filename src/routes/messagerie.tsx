import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessagesSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { usePermissions } from "@/lib/ectt";

export const Route = createFileRoute("/messagerie")({
  head: () => ({
    meta: [
      { title: "Messagerie interne — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Échanges par pôle et canal du bureau pour coordonner les activités du English Club Thierry Togola.",
      },
      { property: "og:title", content: "Messagerie interne — ECTT" },
      {
        property: "og:description",
        content: "Discussions par pôle et canal réservé au bureau.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Messagerie />
    </RequireAuth>
  ),
});

function Messagerie() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [channel, setChannel] = useState<"pole" | "bureau">("pole");
  const [text, setText] = useState("");

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", channel, perms.userId],
    enabled: !!perms.userId,
    queryFn: async () => {
      const query = supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      const { data, error } =
        channel === "bureau"
          ? await query.eq("board_only", true)
          : await query.eq("board_only", false);
      if (error) throw error;
      return data;
    },
  });

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("messages").insert({
        sender_id: perms.userId!,
        contenu: text,
        board_only: channel === "bureau",
        department_id: channel === "pole" ? perms.profile?.department_id ?? null : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["messages"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const canPost = channel === "bureau" ? perms.isBoard : !!perms.profile?.department_id;

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <MessagesSquare className="size-6 text-primary" /> Messagerie
      </h1>

      <div className="flex gap-2">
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

      <ul className="space-y-2">
        {messages.map((m) => (
          <li key={m.id} className="surface-card p-3">
            <p className="text-sm">{m.contenu}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {new Date(m.created_at).toLocaleString("fr-FR")}
            </p>
          </li>
        ))}
        {!messages.length && (
          <p className="text-sm text-muted-foreground">Aucun message dans ce canal.</p>
        )}
      </ul>

      <div className="surface-card space-y-2 p-4">
        <Textarea
          placeholder={canPost ? "Votre message…" : "Vous devez appartenir à un pôle pour écrire."}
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
