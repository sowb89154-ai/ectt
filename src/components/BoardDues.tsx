import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Crown, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fcfa, fullName } from "@/lib/ectt";
import { BOARD_DUES_AMOUNT, BOARD_DUES_CATEGORY, currentPeriod, periodLabel, duesMetrics } from "@/lib/board-dues";
import { DuesAssistant, DuesHistory } from "@/components/DuesInsights";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export function BoardDues({ canEdit, userId }: { canEdit: boolean; userId: string | null }) {
  const qc = useQueryClient();
  const [periode, setPeriode] = useState(currentPeriod());
  const [cancellation, setCancellation] = useState<{ id: string; name: string } | null>(null);
  const lastViewed = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    const viewKey = `${userId}:${periode}`;
    if (lastViewed.current === viewKey) return;
    lastViewed.current = viewKey;
    void supabase.from("board_dues_events").insert({ actor_id: userId, periode, event_type: "month_viewed" }).then(({ error }) => {
      if (error) { toast.error("La consultation n’a pas pu être comptabilisée."); return; }
      qc.invalidateQueries({ queryKey: ["board-dues-events", periode] });
    });
  }, [periode, userId, qc]);

  const { data: events = [], error: analyticsError } = useQuery({
    queryKey: ["board-dues-events", periode],
    queryFn: async () => {
      const { data, error } = await supabase.from("board_dues_events").select("event_type, montant").eq("periode", periode);
      if (error) throw error;
      return data;
    },
  });
  const metrics = duesMetrics(events);

  const { data: board = [], isPending: boardLoading, error: boardError } = useQuery({
    queryKey: ["board-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, prenom, nom, fonction").eq("is_board", true).eq("active", true).order("nom");
      if (error) throw error;
      return data;
    },
  });

  const { data: paid = [], isPending: paidLoading, error: paidError } = useQuery({
    queryKey: ["board-dues", periode],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("id, member_id").eq("periode", periode).eq("categorie", BOARD_DUES_CATEGORY).eq("type", "Entrée").not("member_id", "is", null);
      if (error) throw error;
      return data;
    },
  });

  const pay = useMutation({
    mutationFn: async (m: { id: string; prenom: string; nom: string; periode: string }) => {
      if (!canEdit || !userId) throw new Error("Accès réservé aux gestionnaires de trésorerie.");
      const { error } = await supabase.from("transactions").insert({
        type: "Entrée", montant: BOARD_DUES_AMOUNT, categorie: BOARD_DUES_CATEGORY,
        description: `${fullName(m)} — ${periodLabel(m.periode)}`,
        member_id: m.id, periode: m.periode, created_by: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cotisation enregistrée");
      qc.invalidateQueries({ queryKey: ["board-dues"] });
      qc.invalidateQueries({ queryKey: ["board-dues-events"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["cash-balance"] });
      qc.invalidateQueries({ queryKey: ["my-board-dues"] });
    },
    onError: (e: Error) => toast.error(e.message.includes("duplicate") ? "Déjà payée pour ce mois." : e.message),
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      if (!canEdit || !userId) throw new Error("Accès réservé aux gestionnaires de trésorerie.");
      const { data, error } = await supabase.from("transactions").delete().eq("id", id).eq("categorie", BOARD_DUES_CATEGORY).eq("type", "Entrée").select("id");
      if (error) throw error;
      if (!data.length) throw new Error("Ce paiement a déjà été annulé ou n’est pas accessible.");
    },
    onSuccess: () => {
      toast.success("Paiement annulé, cotisation à nouveau impayée");
      setCancellation(null);
      qc.invalidateQueries({ queryKey: ["board-dues"] });
      qc.invalidateQueries({ queryKey: ["board-dues-events"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["cash-balance"] });
      qc.invalidateQueries({ queryKey: ["my-board-dues"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const unpaid = board.filter((b) => !paid.some((p) => p.member_id === b.id)).length;
  const busy = pay.isPending || cancel.isPending;
  const loading = boardLoading || paidLoading;

  return (
    <>
    <section className="surface-card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Crown className="size-5 text-gold" /> Cotisations du bureau</h2>
        <Input aria-label="Mois des cotisations" type="month" value={periode} disabled={busy} onChange={(e) => /^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value) && setPeriode(e.target.value)} className="h-9 w-auto max-w-full" />
      </div>
      <p className="text-xs text-muted-foreground">
        {fcfa(BOARD_DUES_AMOUNT)} par membre et par mois · {board.length - unpaid}/{board.length} payé · reste {fcfa(unpaid * BOARD_DUES_AMOUNT)}
      </p>
      <div className="grid grid-cols-2 gap-3 border-y border-border py-3 sm:grid-cols-4">
        <div><p className="text-xs text-muted-foreground">Consultations du mois</p><p className="font-semibold">{metrics.views}</p></div>
        <div><p className="text-xs text-muted-foreground">Paiements marqués</p><p className="font-semibold">{metrics.marked}</p></div>
        <div><p className="text-xs text-muted-foreground">Annulations</p><p className="font-semibold">{metrics.cancelled}</p></div>
        <div><p className="text-xs text-muted-foreground">Encaissé net</p><p className="font-semibold text-success">{fcfa(metrics.collected)}</p></div>
      </div>
      {analyticsError && <p role="alert" className="text-sm text-destructive">Le suivi analytique est indisponible.</p>}
      {(boardError || paidError) && <p role="alert" className="text-sm text-destructive">Impossible de charger les cotisations.</p>}
      {loading && <p className="text-sm text-muted-foreground">Chargement des cotisations…</p>}
      <ul className="divide-y divide-border">
        {!loading && !paidError && board.map((b) => {
          const payment = paid.find((p) => p.member_id === b.id);
          const ok = !!payment;
          return (
            <li key={b.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{fullName(b)}</p>
                <p className="truncate text-xs text-muted-foreground">{b.fonction}</p>
              </div>
              {ok ? (
                <div className="flex shrink-0 items-center gap-2">
                  <span className="flex items-center gap-1 text-xs font-semibold text-success"><Check className="size-4" /> Payé</span>
                  {canEdit && payment && <Button variant="ghost" size="icon" disabled={busy} aria-label={`Annuler le paiement de ${fullName(b)}`} title="Annuler le paiement" onClick={() => setCancellation({ id: payment.id, name: fullName(b) })}><Undo2 className="size-4" /></Button>}
                </div>
              ) : canEdit ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => pay.mutate({ ...b, periode })}>Marquer payé</Button>
              ) : (
                <span className="text-xs font-semibold text-destructive">Non payé</span>
              )}
            </li>
          );
        })}
        {!loading && !boardError && !board.length && <li className="py-2 text-sm text-muted-foreground">Aucun membre du bureau.</li>}
      </ul>
      <AlertDialog open={!!cancellation} onOpenChange={(open) => { if (!open && !cancel.isPending) setCancellation(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler ce paiement ?</AlertDialogTitle>
            <AlertDialogDescription>Le paiement de {cancellation?.name} pour {periodLabel(periode)} sera retiré de la caisse et la cotisation redeviendra impayée. L’historique de l’annulation sera conservé.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancel.isPending}>Conserver le paiement</AlertDialogCancel>
            <AlertDialogAction disabled={cancel.isPending} onClick={(e) => { e.preventDefault(); if (cancellation) cancel.mutate(cancellation.id); }}>Annuler le paiement</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
    <DuesHistory periode={periode} />
    <DuesAssistant periode={periode} />
    </>
  );
}
