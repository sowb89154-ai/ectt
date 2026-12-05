import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Award, CalendarCheck, Crown, MessageCircle } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fullName, usePermissions, type Profile } from "@/lib/ectt";

export const Route = createFileRoute("/membres/$memberId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Profil membre — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Fiche publique d'un membre du English Club Thierry Togola : pôle, fonction, points et badges.",
      },
      { property: "og:title", content: "Profil membre — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Pôle, fonction, points et badges d'un membre du club.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <MemberProfile />
    </RequireAuth>
  ),
});

function MemberProfile() {
  const { memberId } = Route.useParams();
  const perms = usePermissions();

  const {
    data: member,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["member", memberId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", memberId)
        .single();
      if (error) throw error;
      return data as Profile;
    },
  });

  const { data: pointEvents = [] } = useQuery({
    queryKey: ["member-points", memberId],
    enabled: !!member,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("point_events")
        .select("id, points, reason, created_at")
        .eq("member_id", memberId)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data as { id: string; points: number; reason: string; created_at: string }[];
    },
  });

  const { data: boardRoles = [] } = useQuery({
    queryKey: ["all-roles"],
    enabled: perms.isBoard,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role");
      if (error) throw error;
      return data as { user_id: string; role: string }[];
    },
  });

  const isBoardMember =
    !!member?.is_board ||
    boardRoles.some(
      (r) => r.user_id === memberId && (r.role === "bureau" || r.role === "president"),
    );

  if (isLoading)
    return <p className="text-sm text-muted-foreground">Chargement du profil…</p>;
  if (isError || !member)
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">
          Impossible de charger ce profil. Le membre n'existe peut-être plus.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/membres">
            <ArrowLeft className="size-4" /> Retour à l'annuaire
          </Link>
        </Button>
      </div>
    );

  const isMe = member.id === perms.userId;

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/membres">
          <ArrowLeft className="size-4" /> Annuaire
        </Link>
      </Button>

      <section className="flex items-start gap-4 border-b border-border pb-5">
        <MemberAvatar photoUrl={member.photo_url} name={fullName(member)} className="size-16 text-xl" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <span>{fullName(member)}</span>
            {isBoardMember && <Crown className="size-4 shrink-0 text-gold" />}
          </h1>
          <p className="text-sm text-muted-foreground">
            {member.fonction || "Membre"} · {member.pole}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {member.active ? "Membre actif" : "Compte désactivé"}
          </p>
        </div>
      </section>

      {!member.is_board && (
      <div className="grid grid-cols-2 gap-3">
        <div className="surface-card p-4 text-center">
          <Award className="mx-auto size-5 text-gold" />
          <p className="mt-1 text-2xl font-bold">{member.points}</p>
          <p className="text-xs text-muted-foreground">Points</p>
        </div>
        <div className="surface-card p-4 text-center">
          <CalendarCheck className="mx-auto size-5 text-primary" />
          <p className="mt-1 text-2xl font-bold">{member.badge}</p>
          <p className="text-xs text-muted-foreground">Badge</p>
        </div>
      </div>
      )}

      {!isMe && (
        <Button asChild className="w-full">
          <Link to="/messagerie">
            <MessageCircle className="size-4" /> Envoyer un message
          </Link>
        </Button>
      )}

      <section className="surface-card p-4">
        <h2 className="text-sm font-semibold">Historique des points</h2>
        <ul className="mt-2 space-y-2">
          {pointEvents.map((e) => (
            <li key={e.id} className="surface-card list-card flex items-center justify-between gap-3 p-4 text-sm">
              <div className="min-w-0">
                <p className="truncate">{e.reason}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(e.created_at).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
              <span className="shrink-0 font-semibold text-primary">+{e.points}</span>
            </li>
          ))}
          {!pointEvents.length && (
            <p className="text-sm text-muted-foreground">
              Aucun point enregistré pour le moment.
            </p>
          )}
        </ul>
      </section>
    </div>
  );
}
