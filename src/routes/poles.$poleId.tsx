import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/poles/$poleId")({
  head: () => ({
    meta: [
      { title: "Espace du pôle — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Espace de pôle du English Club Thierry Togola : modules, agenda des séances, ressources et membres du pôle.",
      },
      { property: "og:title", content: "Espace du pôle — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Modules, agenda des séances et ressources du pôle.",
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
