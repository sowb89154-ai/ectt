import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ExternalLink,
  Layers,
  Mail,
  Phone,
  Target,
  Users,
} from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  ADMINISTRATION,
  COMMUNICATION,
  DIRECTION,
  PEDAGOGIE,
  fullName,
  usePermissions,
  type Profile,
} from "@/lib/ectt";

export const Route = createFileRoute("/poles/$poleId/details")({
  head: () => ({
    meta: [
      { title: "Fiche du pôle — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Fiche détaillée d'un pôle du English Club Thierry Togola : objectifs, équipe, contacts et liens utiles.",
      },
      { property: "og:title", content: "Fiche du pôle — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Objectifs, équipe et liens utiles du pôle.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <PoleDetails />
    </RequireAuth>
  ),
});

type Pole = {
  id: string;
  nom: string;
  description: string;
  objectifs?: string;
  liens_externes?: { titre: string; url: string }[];
};

const DEFAULT_OBJECTIFS: Record<string, string[]> = {
  [DIRECTION]: [
    "Définir la vision et la stratégie du club",
    "Superviser les finances et valider les ressources",
    "Coordonner les élections et la gouvernance",
  ],
  [PEDAGOGIE]: [
    "Planifier et animer les séances d'anglais",
    "Attribuer les points et badges aux membres",
    "Enrichir la bibliothèque de ressources",
  ],
  [COMMUNICATION]: [
    "Publier les annonces officielles du club",
    "Animer la communauté (stories, réseaux)",
    "Gérer les relations internes et externes",
  ],
  [ADMINISTRATION]: [
    "Tenir la trésorerie (cotisations, dépenses, bilan)",
    "Gérer l'annuaire et les adhésions",
    "Assurer le suivi administratif du club",
  ],
};

function PoleDetails() {
  const { poleId } = Route.useParams();
  const perms = usePermissions();

  const { data: pole, isLoading, isError } = useQuery({
    queryKey: ["pole-details", poleId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("departments")
        .select("*")
        .eq("id", poleId)
        .maybeSingle();
      if (error) throw error;
      return data as Pole | null;
    },
  });

  const { data: team = [] } = useQuery({
    queryKey: ["pole-team", poleId],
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

  // Coordonnées : lisibles uniquement par le bureau (règle de confidentialité)
  const { data: contacts = [] } = useQuery({
    queryKey: ["pole-contacts", poleId],
    enabled: perms.isBoard,
    queryFn: async () => {
      const ids = team.map((m) => m.id);
      if (!ids.length) return [];
      const { data, error } = await supabase
        .from("profile_contacts")
        .select("*")
        .in("user_id", ids);
      if (error) throw error;
      return data;
    },
  });

  if (isLoading || perms.loading)
    return <p className="text-sm text-muted-foreground">Chargement de la fiche du pôle…</p>;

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

  const objectifs = (pole.objectifs ?? "").trim();
  const fallback = DEFAULT_OBJECTIFS[pole.nom] ?? [];
  const liens = (pole.liens_externes ?? []).filter((l) => l.url);
  const contactOf = (id: string) => contacts.find((c) => c.user_id === id);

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

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Target className="size-5 text-primary" /> Objectifs
        </h2>
        {objectifs ? (
          <p className="mt-3 whitespace-pre-line text-sm">{objectifs}</p>
        ) : (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {fallback.map((o) => (
              <li key={o}>{o}</li>
            ))}
            {!fallback.length && <li>Objectifs à préciser par le bureau.</li>}
          </ul>
        )}
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Users className="size-5 text-primary" /> Équipe du pôle
        </h2>
        <ul className="mt-3 space-y-2">
          {team.map((m) => {
            const c = contactOf(m.id);
            return (
              <li key={m.id} className="rounded-xl bg-muted px-3 py-2">
                <Link
                  to="/membres/$memberId"
                  params={{ memberId: m.id }}
                  className="flex items-center gap-3"
                >
                  <MemberAvatar photoUrl={m.photo_url} name={fullName(m)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{fullName(m)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {m.fonction || "Membre"}
                    </span>
                  </span>
                </Link>
                {perms.isBoard && c && (
                  <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 pl-[52px] text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="size-3" /> {c.email}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-3" /> {c.telephone}
                    </span>
                  </p>
                )}
              </li>
            );
          })}
          {!team.length && (
            <p className="text-sm text-muted-foreground">Aucun membre rattaché à ce pôle.</p>
          )}
        </ul>
        {!perms.isBoard && team.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Les coordonnées des membres sont réservées au bureau.
          </p>
        )}
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ExternalLink className="size-5 text-primary" /> Liens utiles
        </h2>
        <ul className="mt-3 space-y-2">
          {liens.map((l) => (
            <li key={l.url}>
              <a
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm font-semibold text-primary underline-offset-4 transition hover:bg-accent hover:underline"
              >
                <ExternalLink className="size-4 shrink-0" />
                <span className="truncate">{l.titre || l.url}</span>
              </a>
            </li>
          ))}
          {!liens.length && (
            <p className="text-sm text-muted-foreground">
              Aucun lien externe pour ce pôle pour le moment.
            </p>
          )}
        </ul>
      </section>

      {(perms.profile?.department_id === poleId || perms.isBoard) && (
        <Button asChild variant="outline" size="sm">
          <Link to="/poles/$poleId" params={{ poleId }}>
            Ouvrir l&apos;espace de travail du pôle
          </Link>
        </Button>
      )}
    </div>
  );
}
