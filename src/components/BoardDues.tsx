import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Crown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fcfa, fullName } from "@/lib/ectt";
import { BOARD_DUES_AMOUNT, BOARD_DUES_CATEGORY, currentPeriod, periodLabel } from "@/lib/board-dues";

export function BoardDues({ canEdit, userId }: { canEdit: boolean; userId: string | null }) {
  const qc = useQueryClient();
  const [periode, setPeriode] = useState(currentPeriod());

  const { data: board = [] } = useQuery({
    queryKey: ["board-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, prenom, nom, fonction").eq("is_board", true).eq("active", true).order("nom");
      if (error) throw error;
      return data;
    },
  });

  const { data: paid = [] } = useQuery({
    queryKey: ["board-dues", periode],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("member_id").eq("periode", periode).not("member_id", "is", null);
      if (error) throw error;
      return data.map((d) => d.member_id as string);
    },
  });

  const pay = useMutation({
    mutationFn: async (m: { id: string; prenom: string; nom: string }) => {
      const { error } = await supabase.from("transactions").insert({
        type: "Entrée", montant: BOARD_DUES_AMOUNT, categorie: BOARD_DUES_CATEGORY,
        description: `${fullName(m)} — ${periodLabel(periode)}`,
        member_id: m.id, periode, created_by: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cotisation enregistrée");
      qc.invalidateQueries({ queryKey: ["board-dues", periode] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
    onError: (e: Error) => toast.error(e.message.includes("duplicate") ? "Déjà payée pour ce mois." : e.message),
  });

  const unpaid = board.filter((b) => !paid.includes(b.id)).length;

  return (
    <section className="surface-card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Crown className="size-5 text-gold" /> Cotisations du bureau</h2>
        <Input type="month" value={periode} onChange={(e) => e.target.value && setPeriode(e.target.value)} className="h-9 w-auto" />
      </div>
      <p className="text-xs text-muted-foreground">
        {fcfa(BOARD_DUES_AMOUNT)} par membre et par mois · {board.length - unpaid}/{board.length} payé · reste {fcfa(unpaid * BOARD_DUES_AMOUNT)}
      </p>
      <ul className="divide-y divide-border">
        {board.map((b) => {
          const ok = paid.includes(b.id);
          return (
            <li key={b.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{fullName(b)}</p>
                <p className="truncate text-xs text-muted-foreground">{b.fonction}</p>
              </div>
              {ok ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-success"><Check className="size-4" /> Payé</span>
              ) : canEdit ? (
                <Button size="sm" variant="outline" disabled={pay.isPending} onClick={() => pay.mutate(b)}>Marquer payé</Button>
              ) : (
                <span className="text-xs font-semibold text-destructive">Non payé</span>
              )}
            </li>
          );
        })}
        {!board.length && <p className="py-2 text-sm text-muted-foreground">Aucun membre du bureau.</p>}
      </ul>
    </section>
  );
}
