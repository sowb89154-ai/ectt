import { createFileRoute, Link } from "@tanstack/react-router";
import { Layers, Lock } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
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
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Layers className="size-6 text-primary" /> Les pôles
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Chaque pôle dispose de son espace : missions, agenda des séances et ressources.
        </p>
      </header>

      {isLoading && <p className="text-sm text-muted-foreground">Chargement des pôles…</p>}
      {isError && (
        <p className="text-sm text-destructive">
          Impossible de charger les pôles pour le moment.
        </p>
      )}

      <ul className="space-y-3">
        {actifs.map((d) => {
          const mine = perms.profile?.department_id === d.id;
          const open = mine || perms.isBoard;
          return (
            <li key={d.id} className="surface-card p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{d.nom}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{d.description}</p>
                </div>
                {mine && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Mon pôle
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <Link
                  to="/poles/$poleId/details"
                  params={{ poleId: d.id }}
                  className="inline-flex text-sm font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Voir la fiche du pôle
                </Link>
                {open ? (
                  <Link
                    to="/poles/$poleId"
                    params={{ poleId: d.id }}
                    className="inline-flex text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Ouvrir l'espace du pôle
                  </Link>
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
