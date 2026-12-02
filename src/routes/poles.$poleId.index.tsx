import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  Layers,
  Lock,
  Users,
} from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { FileAttachment } from "@/components/FileAttachment";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  ADMINISTRATION,
  COMMUNICATION,
  DIRECTION,
  PEDAGOGIE,
  formatDate,
  fullName,
  usePermissions,
  type Profile,
} from "@/lib/ectt";

export const Route = createFileRoute("/poles/$poleId/")({
  head: () => ({ meta: [
    { title: "Modules du pôle — ECTT Club Connect" },
    { name: "description", content: "Agenda, ressources et échanges de votre pôle ECTT." },
    { property: "og:title", content: "Modules du pôle — ECTT Club Connect" },
    { property: "og:description", content: "Retrouvez les activités et ressources de votre équipe ECTT." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <RequireAuth>
      <PoleSpace />
    </RequireAuth>
  ),
});

type ModuleLink = { to: string; label: string; desc: string };

const COMMON: ModuleLink[] = [
  { to: "/seances", label: "Séances", desc: "Calendrier et présences" },
  { to: "/ressources", label: "Ressources", desc: "Bibliothèque du club" },
  { to: "/messagerie", label: "Messages", desc: "Canal du pôle" },
  { to: "/stories", label: "Stories", desc: "Vie du club" },
];

const BY_POLE: Record<string, ModuleLink[]> = {
  [ADMINISTRATION]: [
    { to: "/finances", label: "Trésorerie", desc: "Entrées, dépenses et bilan" },
    { to: "/membres", label: "Annuaire", desc: "Fiches et adhésions" },
  ],
  [DIRECTION]: [
    { to: "/finances", label: "Supervision financière", desc: "Contrôle du budget" },
    { to: "/annonces", label: "Annonces", desc: "Communication officielle" },
    { to: "/ressources", label: "Validation des ressources", desc: "Approuver les supports" },
    { to: "/elections", label: "Élections", desc: "Scrutins du club" },
  ],
  [COMMUNICATION]: [
    { to: "/annonces", label: "Annonces", desc: "Publier les actualités" },
    { to: "/stories", label: "Stories", desc: "Animer la communauté" },
  ],
  [PEDAGOGIE]: [
    { to: "/seances", label: "Gestion des séances", desc: "Planifier et pointer" },
    { to: "/ressources", label: "Proposer des ressources", desc: "Enrichir la bibliothèque" },
  ],
};

function PoleSpace() {
  const { poleId } = Route.useParams();
  const perms = usePermissions();

  const { data: pole, isLoading, isError } = useQuery({
    queryKey: ["pole", poleId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("departments")
        .select("*")
        .eq("id", poleId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const allowed = perms.isBoard || perms.profile?.department_id === poleId;

  const { data: members = [] } = useQuery({
    queryKey: ["pole-members", poleId],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("department_id", poleId)
        .eq("active", true)
        .order("nom");
      if (error) throw error;
      return data as Profile[];
    },
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ["pole-sessions"],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sessions")
        .select("*")
        .order("session_date", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const { data: resources = [] } = useQuery({
    queryKey: ["pole-resources"],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resources")
        .select("*")
        .eq("validated", true)
        .order("created_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return data;
    },
  });

  if (perms.loading || isLoading)
    return <p className="text-sm text-muted-foreground">Chargement de l'espace du pôle…</p>;

  if (isError || !pole)
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">Ce pôle est introuvable.</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/poles">
            <ArrowLeft className="size-4" /> Retour aux pôles
          </Link>
        </Button>
      </div>
    );

  if (!allowed)
    return (
      <div className="surface-card space-y-3 p-6 text-center">
        <Lock className="mx-auto size-6 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          L'espace du pôle {pole.nom} est réservé à ses membres et au bureau.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/poles">
            <ArrowLeft className="size-4" /> Retour aux pôles
          </Link>
        </Button>
      </div>
    );

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = sessions.filter((s) => s.session_date >= today);
  const past = [...sessions].filter((s) => s.session_date < today).reverse().slice(0, 5);
  const modules = [...(BY_POLE[pole.nom] ?? []), ...COMMON];

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/poles">
          <ArrowLeft className="size-4" /> Les pôles
        </Link>
      </Button>

      <header className="surface-card p-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Layers className="size-6 text-primary" /> {pole.nom}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{pole.description}</p>
      </header>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Modules du pôle</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {modules.map((m) => (
            <Link key={`${m.to}-${m.label}`} to={m.to} className="surface-card p-4 transition hover:bg-muted">
              <p className="font-semibold">{m.label}</p>
              <p className="text-xs text-muted-foreground">{m.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CalendarCheck className="size-5 text-primary" /> Agenda des séances
        </h2>
        <ul className="mt-3 space-y-2">
          {upcoming.map((s) => (
            <li key={s.id} className="rounded-xl bg-muted px-3 py-2">
              <p className="text-sm font-semibold">{s.titre}</p>
              <p className="text-xs text-muted-foreground">
                {formatDate(s.session_date)} · {s.lieu || "Lieu à confirmer"}
              </p>
            </li>
          ))}
          {!upcoming.length && (
            <p className="text-sm text-muted-foreground">Aucune séance à venir pour l'instant.</p>
          )}
        </ul>
        {past.length > 0 && (
          <>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Séances passées
            </p>
            <ul className="mt-2 space-y-1">
              {past.map((s) => (
                <li key={s.id} className="flex justify-between text-sm">
                  <span className="truncate">{s.titre}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDate(s.session_date)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <BookOpen className="size-5 text-primary" /> Ressources
        </h2>
        <ul className="mt-3 space-y-2">
          {resources.map((r) => (
            <li key={r.id} className="rounded-xl bg-muted px-3 py-2">
              {r.url ? (
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {r.titre}
                </a>
              ) : (
                <p className="text-sm font-semibold">{r.titre}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {r.categorie} · {r.format}
              </p>
              {r.attachment_path && (
                <div className="mt-2">
                  <FileAttachment
                    bucket="resources"
                    path={r.attachment_path}
                    name={r.attachment_name}
                  />
                </div>
              )}
            </li>
          ))}
          {!resources.length && (
            <p className="text-sm text-muted-foreground">Aucune ressource validée pour le moment.</p>
          )}
        </ul>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link to="/ressources">Voir toute la bibliothèque</Link>
        </Button>
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Users className="size-5 text-primary" /> Membres du pôle
        </h2>
        <ul className="mt-3 space-y-2">
          {members.map((m) => (
            <li key={m.id}>
              <Link
                to="/membres/$memberId"
                params={{ memberId: m.id }}
                className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-muted"
              >
                <MemberAvatar photoUrl={m.photo_url} name={fullName(m)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{fullName(m)}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {m.fonction || "Membre"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
          {!members.length && (
            <p className="text-sm text-muted-foreground">Aucun membre rattaché à ce pôle.</p>
          )}
        </ul>
      </section>
    </div>
  );
}
