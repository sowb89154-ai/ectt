import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { PageHeading } from "@/components/PageHeading";
import { Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/ectt";

export const Route = createFileRoute("/elections")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Élections du bureau — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Votez en toute transparence pour le bureau du English Club Thierry Togola : un membre, une voix.",
      },
      { property: "og:title", content: "Élections du bureau — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Un membre, une voix : élections du bureau ECTT.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Elections />
    </RequireAuth>
  ),
});

function Elections() {
  const { userId } = useSession();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ["elections", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [elections, candidates, votes] = await Promise.all([
        supabase.from("elections").select("*").order("created_at", { ascending: false }),
        supabase.from("candidates").select("*").order("votes", { ascending: false }),
        supabase.from("votes").select("election_id, candidate_id").eq("voter_id", userId!),
      ]);
      return {
        elections: elections.data ?? [],
        candidates: candidates.data ?? [],
        myVotes: votes.data ?? [],
      };
    },
  });

  const vote = useMutation({
    mutationFn: async (v: { election_id: string; candidate_id: string }) => {
      const { error } = await supabase.from("votes").insert({ ...v, voter_id: userId! });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Vote enregistré");
      qc.invalidateQueries({ queryKey: ["elections"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Vote impossible"),
  });

  return (
    <div className="space-y-4">
      <PageHeading title="Élections" icon={Vote} />
      {(data?.elections ?? []).map((el) => {
        const cands = (data?.candidates ?? []).filter((c) => c.election_id === el.id);
        const total = cands.reduce((a, c) => a + c.votes, 0) || 1;
        const myVote = (data?.myVotes ?? []).find((v) => v.election_id === el.id);
        return (
          <section key={el.id} className="surface-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">{el.titre}</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs ${
                  el.active ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"
                }`}
              >
                {el.active ? "En cours" : "Clôturée"}
              </span>
            </div>
            <ul className="mt-3 space-y-3">
              {cands.map((c) => (
                <li key={c.id} className="surface-card list-card p-4">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium">{c.nom}</span>
                    <span className="text-muted-foreground">{c.votes} voix</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.round((c.votes / total) * 100)}%` }}
                    />
                  </div>
                  {el.active && !myVote && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-2"
                      disabled={vote.isPending}
                      onClick={() => vote.mutate({ election_id: el.id, candidate_id: c.id })}
                    >
                      Voter pour {c.nom}
                    </Button>
                  )}
                  {myVote?.candidate_id === c.id && (
                    <p className="mt-1 text-xs text-success">Votre vote</p>
                  )}
                </li>
              ))}
              {!cands.length && (
                <p className="text-sm text-muted-foreground">Aucun candidat déclaré.</p>
              )}
            </ul>
          </section>
        );
      })}
      {!data?.elections.length && (
        <p className="text-sm text-muted-foreground">Aucune élection ouverte.</p>
      )}
    </div>
  );
}
