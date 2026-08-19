import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { fullName, type Profile } from "@/lib/ectt";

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
      <Membres />
    </RequireAuth>
  ),
});

function Membres() {
  const [q, setQ] = useState("");
  const { data: members = [] } = useQuery({
    queryKey: ["members"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("points", { ascending: false });
      if (error) throw error;
      return data as Profile[];
    },
  });

  const filtered = members.filter((m) =>
    `${m.prenom} ${m.nom} ${m.pole}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Membres</h1>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Rechercher un membre ou un pôle"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <ul className="space-y-2">
        {filtered.map((m) => (
          <li key={m.id} className="surface-card flex items-center gap-3 p-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-accent font-semibold text-accent-foreground">
              {(m.prenom[0] ?? "M").toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{fullName(m)}</p>
              <p className="truncate text-xs text-muted-foreground">
                {m.pole} · {m.active ? "actif" : "inactif"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold">{m.points} pts</p>
              <p className="text-xs text-gold-foreground">{m.badge}</p>
            </div>
          </li>
        ))}
        {!filtered.length && (
          <p className="text-sm text-muted-foreground">Aucun membre trouvé.</p>
        )}
      </ul>
    </div>
  );
}
