import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { History, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fcfa, fullName } from "@/lib/ectt";
import { periodLabel } from "@/lib/board-dues";
import { askDuesAssistant } from "@/lib/dues-ai.functions";

export function DuesHistory({ periode }: { periode: string }) {
  const [all, setAll] = useState(false);
  const { data = [], isPending, error } = useQuery({
    queryKey: ["board-dues-events", "history", all ? "all" : periode],
    queryFn: async () => {
      let q = supabase.from("board_dues_events").select("id, periode, event_type, montant, member_id, actor_id, created_at").neq("event_type", "month_viewed").order("created_at", { ascending: false }).limit(200);
      if (!all) q = q.eq("periode", periode);
      const { data: rows, error: e } = await q;
      if (e) throw e;
      const ids = [...new Set(rows.flatMap((r) => [r.member_id, r.actor_id]).filter((x): x is string => !!x))];
      const { data: people } = ids.length ? await supabase.from("profiles").select("id, prenom, nom").in("id", ids) : { data: [] };
      const names = new Map((people ?? []).map((p) => [p.id, fullName(p)]));
      return rows.map((r) => ({ ...r, member: names.get(r.member_id ?? "") ?? "Membre inconnu", actor: names.get(r.actor_id ?? "") ?? "Inconnu" }));
    },
  });
  return (
    <section className="surface-card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><History className="size-5 text-primary" /> Historique des cotisations</h2>
        <Button size="sm" variant="outline" onClick={() => setAll(!all)}>{all ? `Seulement ${periodLabel(periode)}` : "Tous les mois"}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">Impossible de charger l’historique.</p>}
      {isPending && <p className="text-sm text-muted-foreground">Chargement…</p>}
      <ul className="divide-y divide-border">
        {data.map((e) => {
          const cancelled = e.event_type === "payment_cancelled";
          return (
            <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{e.member} · {periodLabel(e.periode)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {cancelled ? "Annulé" : "Marqué payé"} par {e.actor} · {new Date(e.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "UTC" })}
                </p>
              </div>
              <span className={`shrink-0 text-sm font-semibold ${cancelled ? "text-destructive" : "text-success"}`}>{cancelled ? "−" : "+"}{fcfa(e.montant)}</span>
            </li>
          );
        })}
        {!isPending && !error && !data.length && <li className="py-2 text-sm text-muted-foreground">Aucun paiement enregistré.</li>}
      </ul>
    </section>
  );
}

export function DuesAssistant({ periode }: { periode: string }) {
  const ask = useServerFn(askDuesAssistant);
  const [question, setQuestion] = useState("");
  const m = useMutation({ mutationFn: (q: string) => ask({ data: { question: q, periode } }) });
  const send = (q: string) => { if (q.trim().length >= 3) m.mutate(q.trim()); };
  return (
    <section className="surface-card space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 text-gold" /> Assistant cotisations</h2>
      <div className="flex flex-wrap gap-2">
        {["Résume les retards et les montants encaissés", `Qui n’a pas encore payé pour ${periodLabel(periode)} ?`].map((s) => (
          <Button key={s} size="sm" variant="outline" disabled={m.isPending} onClick={() => { setQuestion(s); send(s); }}>{s}</Button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(question); }}>
        <Input aria-label="Question sur les cotisations" placeholder="Posez une question sur les cotisations…" value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} />
        <Button type="submit" disabled={m.isPending || question.trim().length < 3}>{m.isPending ? "Analyse…" : "Demander"}</Button>
      </form>
      {m.isError && <p role="alert" className="text-sm text-destructive">L’assistant est indisponible pour le moment.</p>}
      {m.data?.error && <p role="alert" className="text-sm text-destructive">{m.data.error}</p>}
      {m.data?.answer && <p className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{m.data.answer}</p>}
    </section>
  );
}
