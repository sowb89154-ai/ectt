import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  question: z.string().trim().min(3).max(500),
  periode: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});

export const askDuesAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    // RLS limits these reads to treasury managers; an empty event read means no access.
    const [events, board, tx] = await Promise.all([
      supabase.from("board_dues_events").select("periode, event_type, montant, member_id, actor_id, created_at").neq("event_type", "month_viewed").order("created_at", { ascending: false }).limit(500),
      supabase.from("profiles").select("id, prenom, nom, fonction").eq("is_board", true).eq("active", true),
      supabase.from("transactions").select("member_id, periode, montant").eq("categorie", "Cotisation bureau").eq("type", "Entrée").not("member_id", "is", null).limit(1000),
    ]);
    if (events.error || tx.error) return { answer: null, error: "Accès réservé aux responsables de la trésorerie." };
    const names = new Map((board.data ?? []).map((b) => [b.id, `${b.prenom} ${b.nom}`]));
    const name = (id: string | null) => (id && names.get(id)) || "membre inconnu";
    const context_ = {
      mois_selectionne: data.periode,
      montant_mensuel_fcfa: 1000,
      bureau_actif: (board.data ?? []).map((b) => ({ nom: `${b.prenom} ${b.nom}`, fonction: b.fonction })),
      paiements_actuels: (tx.data ?? []).map((t) => ({ membre: name(t.member_id), mois: t.periode, montant: t.montant })),
      historique: (events.data ?? []).map((e) => ({ type: e.event_type === "payment_marked" ? "paiement" : "annulation", mois: e.periode, membre: name(e.member_id), auteur: name(e.actor_id), montant: e.montant, date: e.created_at })),
    };
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: "Tu es l'assistant de trésorerie du club ECTT (Mali, FCFA). Réponds en français, brièvement, uniquement à partir des données JSON fournies. Un membre du bureau est en retard pour un mois s'il n'a pas de paiement actuel pour ce mois. Donne des montants exacts en FCFA. Si les données ne permettent pas de répondre, dis-le.",
        input: [{ role: "user", content: `Données:\n${JSON.stringify(context_)}\n\nQuestion: ${data.question}` }],
      });
      const answer = res.output
        .flatMap((o) => (o.type === "message" ? o.content : []))
        .map((c) => (c.type === "output_text" ? c.text : ""))
        .join("")
        .trim();
      return { answer: answer || "Aucune réponse.", error: null };
    } catch (e) {
      console.error("dues assistant", e);
      const code = e instanceof GatewayError ? e.code : "";
      return { answer: null, error: code === "payment_required" ? "Crédits IA épuisés." : code === "rate_limited" ? "Trop de demandes, réessayez dans un instant." : "L'assistant est indisponible pour le moment." };
    }
  });
