import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/poles")({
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
      <Outlet />
    </RequireAuth>
  ),
});
