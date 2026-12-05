import { PageHeading } from "@/components/PageHeading";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, fullName, usePermissions } from "@/lib/ectt";

export const Route = createFileRoute("/seances")({
  head: () => ({
    meta: [
      { title: "Séances & présences — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Calendrier des séances du English Club Thierry Togola et suivi des présences, retards et participations.",
      },
      { property: "og:title", content: "Séances & présences — ECTT" },
      {
        property: "og:description",
        content: "Séances hebdomadaires et points de participation du club.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Seances />
    </RequireAuth>
  ),
});

const STATUSES = [
  { value: "present", label: "Présent (+3)" },
  { value: "retard", label: "Retard (+1)" },
  { value: "participation", label: "Participation (+5)" },
];

function Seances() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const [form, setForm] = useState({ titre: "", session_date: "", lieu: "" });
  const [mark, setMark] = useState({ member_id: "", session_id: "", status: "present" });

  const { data: sessions = [] } = useQuery({
    queryKey: ["sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sessions")
        .select("*")
        .order("session_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: members = [] } = useQuery({
    queryKey: ["members-min"],
    enabled: perms.canTeach,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, prenom, nom")
        .eq("active", true)
        .eq("is_board", false)
        .order("nom");
      if (error) throw error;
      return data;
    },
  });

  const { data: myAttendance = [] } = useQuery({
    queryKey: ["my-attendance", perms.userId],
    enabled: !!perms.userId && perms.profile?.is_board === false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance")
        .select("*")
        .eq("member_id", perms.userId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
  });

  const createSession = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("sessions").insert({
        titre: form.titre,
        session_date: form.session_date || new Date().toISOString().slice(0, 10),
        lieu: form.lieu,
        created_by: perms.userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Séance planifiée");
      setForm({ titre: "", session_date: "", lieu: "" });
      qc.invalidateQueries({ queryKey: ["sessions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const markAttendance = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("attendance").insert({
        member_id: mark.member_id,
        session_id: mark.session_id || null,
        status: mark.status,
        created_by: perms.userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Présence enregistrée, points attribués");
      qc.invalidateQueries({ queryKey: ["my-attendance"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <PageHeading title="Séances" icon={CalendarCheck} />

      <ul className="grid gap-3 md:grid-cols-2">
        {sessions.map((s) => (
          <li key={s.id} className="surface-card list-card p-5">
            <h2 className="text-base font-semibold">{s.titre}</h2>
            <p className="mt-2 text-xs text-muted-foreground">
              {formatDate(s.session_date)} · {s.lieu || "Lieu à confirmer"}
            </p>
          </li>
        ))}
        {!sessions.length && (
          <p className="text-sm text-muted-foreground">Aucune séance planifiée.</p>
        )}
      </ul>

      {!perms.profile?.is_board && (
      <section className="surface-card p-5">
        <h2 className="text-lg font-semibold">Mes présences</h2>
        <ul className="mt-3 space-y-2">
          {myAttendance.map((a) => (
            <li key={a.id} className="flex justify-between rounded-xl bg-muted px-3 py-2 text-sm">
              <span>{formatDate(a.session_date)}</span>
              <span className="text-muted-foreground">{a.status}</span>
            </li>
          ))}
          {!myAttendance.length && (
            <p className="text-sm text-muted-foreground">Aucune présence enregistrée.</p>
          )}
        </ul>
      </section>
      )}

      {perms.canTeach && (
        <>
          <section className="surface-card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Planifier une séance</h2>
            <Input
              placeholder="Titre"
              value={form.titre}
              onChange={(e) => setForm({ ...form, titre: e.target.value })}
            />
            <Input
              type="date"
              value={form.session_date}
              onChange={(e) => setForm({ ...form, session_date: e.target.value })}
            />
            <Input
              placeholder="Lieu"
              value={form.lieu}
              onChange={(e) => setForm({ ...form, lieu: e.target.value })}
            />
            <Button onClick={() => createSession.mutate()} disabled={!form.titre}>
              Créer la séance
            </Button>
          </section>

          <section className="surface-card space-y-3 p-5">
            <h2 className="text-lg font-semibold">Marquer une présence</h2>
            <p className="text-sm text-muted-foreground">Les membres du bureau ne sont pas concernés par le suivi des présences.</p>
            <select
              aria-label="Membre à pointer"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={mark.member_id}
              onChange={(e) => setMark({ ...mark, member_id: e.target.value })}
            >
              <option value="">Membre…</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {fullName(m)}
                </option>
              ))}
            </select>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={mark.session_id}
              onChange={(e) => setMark({ ...mark, session_id: e.target.value })}
            >
              <option value="">Séance (optionnel)…</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.titre}
                </option>
              ))}
            </select>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={mark.status}
              onChange={(e) => setMark({ ...mark, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <Button onClick={() => markAttendance.mutate()} disabled={!mark.member_id}>
              Enregistrer
            </Button>
          </section>
        </>
      )}
    </div>
  );
}
