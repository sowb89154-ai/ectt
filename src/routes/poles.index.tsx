import { createFileRoute, Link } from "@tanstack/react-router";
import { Layers, Lock } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { PageHeading } from "@/components/PageHeading";
import { Button } from "@/components/ui/button";
import { useDepartments, usePermissions } from "@/lib/ectt";

export const Route = createFileRoute("/poles/")({
  head: () => ({
    meta: [
      { title: "Les pôles — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Les pôles du English Club Thierry Togola : missions, agenda des séances et ressources réservés à leurs membres.",
      },
      { property: "og:title", content: "Les pôles — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Missions, agenda et ressources de chaque pôle du club.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Poles />
    </RequireAuth>
  ),
});

function Poles() {
  const perms = usePermissions();
  const { data: departments = [], isLoading, isError } = useDepartments();
  const actifs = departments.filter((d) => d.active);

  return (
    <div className="space-y-5">
      <PageHeading title="Les pôles" icon={Layers} />

      {isLoading && <p className="text-sm text-muted-foreground">Chargement des pôles…</p>}
      {isError && (
        <p className="text-sm text-destructive">
          Impossible de charger les pôles pour le moment.
        </p>
      )}

      <ul className="grid items-start gap-4 lg:grid-cols-2">
        {actifs.map((d) => {
          const mine = perms.profile?.department_id === d.id;
          const open = mine || perms.isBoard;
          return (
            <li key={d.id} className="surface-card list-card p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-base font-semibold">{d.nom}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{d.description}</p>
                </div>
                {mine && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Mon pôle
                  </span>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <Button asChild variant="outline" size="sm"><Link
                  to="/poles/$poleId/details"
                  params={{ poleId: d.id }}
                >
                  Fiche du pôle
                </Link></Button>
                {open ? (
                  <Button asChild variant="secondary" size="sm"><Link
                    to="/poles/$poleId"
                    params={{ poleId: d.id }}
                  >
                    Espace du pôle
                  </Link></Button>
                ) : (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="size-3.5" /> Espace réservé aux membres de ce pôle
                  </p>
                )}
              </div>
            </li>
          );
        })}
        {!isLoading && !actifs.length && (
          <p className="text-sm text-muted-foreground">Aucun pôle actif pour le moment.</p>
        )}
      </ul>
    </div>
  );
}
