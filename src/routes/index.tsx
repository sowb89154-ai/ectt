import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Award, CalendarCheck, Coins, Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { BOARD_DUES_AMOUNT, BOARD_DUES_CATEGORY, boardDuesStatus } from "@/lib/board-dues";
import {
  fcfa,
  formatDate,
  fullName,
  useProfile,
  usePermissions,
  useSession,
} from "@/lib/ectt";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tableau de bord — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Suivez vos points, vos présences, vos cotisations et les dernières annonces du English Club Thierry Togola.",
      },
      { property: "og:title", content: "Tableau de bord — ECTT Club Connect" },
      {
        property: "og:description",
        content: "L'espace membre du English Club Thierry Togola.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  ),
});

function Dashboard() {
  const { userId } = useSession();
  const { data: profile } = useProfile(userId);
  const perms = usePermissions();

  const { data: stats } = useQuery({
    queryKey: ["dashboard-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) throw new Error("Session requise");
      const [members, tx, attendance, top, announcements] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("active", true),
        supabase.from("transactions").select("type, montant"),
        supabase.from("attendance").select("id", { count: "exact", head: true }).eq("member_id", userId),
        supabase.from("profiles").select("prenom, nom, points, badge").eq("is_board", false).order("points", { ascending: false }).limit(5),
        supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(3),
      ]);
      const solde = (tx.data ?? []).reduce(
        (acc, t) => acc + (t.type === "Entrée" ? t.montant : -t.montant),
        0,
      );
      return {
        members: members.count ?? 0,
        solde,
        presences: attendance.count ?? 0,
        top: top.data ?? [],
        announcements: announcements.data ?? [],
      };
    },
  });

  const { data: paidDues = [], isPending: duesLoading, error: duesError } = useQuery({
    queryKey: ["my-board-dues", userId],
    enabled: !!userId && profile?.is_board === true,
    queryFn: async () => {
      if (!userId) throw new Error("Session requise");
      const { data, error } = await supabase
        .from("transactions")
        .select("periode")
        .eq("member_id", userId)
        .eq("categorie", BOARD_DUES_CATEGORY)
        .eq("type", "Entrée");
      if (error) throw error;
      return (data ?? [])
        .map((payment) => payment.periode)
        .filter((periode): periode is string => !!periode);
    },
  });
  const duesSummary = boardDuesStatus(paidDues);

  return (
    <div className="space-y-7">
      <section className="border-b border-border pb-6">
        <p className="text-sm text-muted-foreground">Votre espace membre</p>
        <h1 className="mt-1 text-2xl font-semibold md:text-3xl">
          {profile ? fullName(profile) : "Membre ECTT"}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          {!profile?.is_board && (
            <>
              <span className="rounded-full bg-gold px-3 py-1 font-semibold text-gold-foreground">
                {profile?.badge ?? "Bronze"}
              </span>
              <span className="text-muted-foreground">
                {profile?.points ?? 0} points
              </span>
            </>
          )}
          <span className="text-muted-foreground">
            {perms.dept ? `Pôle ${perms.dept}` : profile?.fonction || "Membre"}
          </span>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Chiffres du club">
        <StatCard icon={Users} label="Membres actifs" value={String(stats?.members ?? 0)} />
        {perms.canViewFinance && (
          <StatCard icon={Coins} label="Solde caisse" value={fcfa(stats?.solde ?? 0)} />
        )}
        {!profile?.is_board && (
          <>
            <StatCard icon={CalendarCheck} label="Mes présences" value={String(stats?.presences ?? 0)} />
            <StatCard icon={Award} label="Mon badge" value={profile?.badge ?? "Bronze"} />
          </>
        )}
      </section>

      {profile?.is_board && (
        <section className="surface-card space-y-4 p-5" aria-label="Mon statut de cotisation">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Coins className="size-5 text-gold" /> Ma cotisation du bureau
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">{fcfa(BOARD_DUES_AMOUNT)} par mois · dettes comptées depuis le premier paiement</p>
            </div>
            {!duesLoading && !duesError && (
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${duesSummary.upToDate ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
                {duesSummary.upToDate ? "À jour" : `${duesSummary.debts} mois impayé${duesSummary.debts > 1 ? "s" : ""}`}
              </span>
            )}
          </div>
          {duesLoading && <p className="text-sm text-muted-foreground">Chargement de votre statut…</p>}
          {duesError && <p role="alert" className="text-sm text-destructive">Votre statut de cotisation est momentanément indisponible.</p>}
          {!duesLoading && !duesError && (
            <div className="grid grid-cols-2 gap-3">
              <div className="border-l-2 border-destructive/40 pl-3">
                <p className="text-xs text-muted-foreground">Dettes</p>
                <p className="mt-1 text-lg font-semibold">{duesSummary.debts} mois</p>
              </div>
              <div className="border-l-2 border-primary/40 pl-3">
                <p className="text-xs text-muted-foreground">Payés en avance</p>
                <p className="mt-1 text-lg font-semibold">{duesSummary.advance} mois</p>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="grid items-start gap-7 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="surface-card p-5 md:order-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Trophy className="size-5 text-gold" /> Classement des points
        </h2>
        <ol className="mt-3 space-y-2">
          {(stats?.top ?? []).map((m, i) => (
            <li
              key={`${m.prenom}-${m.nom}-${i}`}
              className="flex items-center gap-3 border-b border-border py-3"
            >
              <span className="flex size-7 items-center justify-center text-sm font-semibold text-muted-foreground">
                {i + 1}
              </span>
              <span className="flex-1 truncate text-sm font-medium">{fullName(m)}</span>
              <span className="text-sm text-muted-foreground">{m.points} pts</span>
            </li>
          ))}
          {!stats?.top.length && (
            <p className="text-sm text-muted-foreground">Aucun point attribué pour l'instant.</p>
          )}
        </ol>
      </section>

      <section className="surface-card p-5 md:order-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Dernières annonces</h2>
          <Button asChild variant="ghost" size="icon" title="Toutes les annonces">
            <Link to="/annonces" aria-label="Toutes les annonces"><ArrowUpRight /></Link>
          </Button>
        </div>
        <div className="mt-3 divide-y divide-border">
          {(stats?.announcements ?? []).map((a) => (
            <article key={a.id} className="py-4 first:pt-0">
              <h3 className="text-sm font-semibold">{a.title}</h3>
              <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{a.content}</p>
              <p className="mt-2 text-xs text-muted-foreground">{formatDate(a.created_at)}</p>
            </article>
          ))}
          {!stats?.announcements.length && (
            <p className="text-sm text-muted-foreground">Aucune annonce publiée.</p>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 border-l-2 border-border pl-4 py-1">
      <Icon className="size-4 text-muted-foreground" />
      <p className="mt-2 text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}
