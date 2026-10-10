import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, CalendarCheck, Coins, Trophy, Users } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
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
          "Suivez vos points, vos présences, la caisse du club et les dernières annonces du English Club Thierry Togola.",
      },
      { property: "og:title", content: "Tableau de bord — ECTT Club Connect" },
      {
        property: "og:description",
        content: "L'espace membre du English Club Thierry Togola.",
      },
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
      const [members, tx, attendance, top, announcements] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("active", true),
        supabase.from("transactions").select("type, montant"),
        supabase.from("attendance").select("id", { count: "exact", head: true }).eq("member_id", userId!),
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

  return (
    <div className="space-y-6">
      <section className="hero-gradient rounded-3xl p-5 text-primary-foreground shadow-[var(--shadow-raise)]">
        <p className="text-xs uppercase tracking-[0.2em] opacity-75">Bienvenue</p>
        <h1 className="mt-1 text-2xl font-bold">
          {profile ? fullName(profile) : "Membre ECTT"}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {!profile?.is_board && (
            <>
              <span className="rounded-full bg-gold px-3 py-1 font-semibold text-gold-foreground">
                {profile?.badge ?? "Bronze"}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1">
                {profile?.points ?? 0} points
              </span>
            </>
          )}
        <span className="rounded-full bg-white/15 px-3 py-1">
            {perms.dept ? `Pôle ${perms.dept}` : profile?.fonction || "Membre"}
          </span>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard icon={Users} label="Membres actifs" value={String(stats?.members ?? 0)} />
        {perms.canViewFinance && (
          <StatCard icon={Coins} label="Solde caisse" value={fcfa(stats?.solde ?? 0)} />
        )}
        <StatCard icon={CalendarCheck} label="Mes présences" value={String(stats?.presences ?? 0)} />
        {!profile?.is_board && (
          <StatCard icon={Award} label="Mon badge" value={profile?.badge ?? "Bronze"} />
        )}
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Trophy className="size-5 text-gold" /> Classement des points
        </h2>
        <ol className="mt-3 space-y-2">
          {(stats?.top ?? []).map((m, i) => (
            <li
              key={`${m.prenom}-${m.nom}-${i}`}
              className="flex items-center gap-3 rounded-xl bg-muted px-3 py-2"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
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

      <section className="surface-card p-5">
        <h2 className="text-lg font-semibold">Dernières annonces</h2>
        <div className="mt-3 space-y-3">
          {(stats?.announcements ?? []).map((a) => (
            <article key={a.id} className="rounded-xl border border-border p-3">
              <h3 className="text-sm font-semibold">{a.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{a.content}</p>
              <p className="mt-2 text-xs text-muted-foreground">{formatDate(a.created_at)}</p>
            </article>
          ))}
          {!stats?.announcements.length && (
            <p className="text-sm text-muted-foreground">Aucune annonce publiée.</p>
          )}
        </div>
      </section>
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
    <div className="surface-card p-4">
      <Icon className="size-5 text-primary" />
      <p className="mt-2 text-xs text-muted-foreground">{label}</p>
      <p className="text-base font-semibold">{value}</p>
    </div>
  );
}
