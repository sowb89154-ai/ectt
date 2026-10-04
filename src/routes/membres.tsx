import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/membres")({
  head: () => ({
    meta: [
      { title: "Annuaire des membres — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Consultez l'annuaire du English Club Thierry Togola : pôles, points et badges de chaque membre.",
      },
      { property: "og:title", content: "Annuaire des membres — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Pôles, points et badges des membres du club.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Outlet />
    </RequireAuth>
  ),
});
