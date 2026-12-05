import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { PageHeading } from "@/components/PageHeading";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ATTACHMENT_ACCEPT, uploadAttachment } from "@/lib/media";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  formatDate,
  fullName,
  logAudit,
  usePermissions,
  useSession,
  type Profile,
} from "@/lib/ectt";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Administration — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Centre d'administration du English Club Thierry Togola : points, présences, trésorerie, annonces, élections et audit.",
      },
      { property: "og:title", content: "Administration — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Gestion complète du club réservée au bureau.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Admin />
    </RequireAuth>
  ),
});

const CATEGORIES = ["Cotisation", "Session", "Impression", "M.E.C.C", "Événement", "Matériel"];

function Admin() {
  const { userId } = useSession();
  const perms = usePermissions();
  const isLoading = perms.loading;
  const canOpen =
    perms.isBoard ||
    perms.canManagePoints ||
    perms.canFinance ||
    perms.canAnnounce ||
    perms.isPresident;
  const qc = useQueryClient();

  const { data: members = [] } = useQuery({
    queryKey: ["members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").order("nom");
      if (error) throw error;
      return data as Profile[];
    },
  });

  const { data: audit = [] } = useQuery({
    queryKey: ["audit"],
    enabled: perms.canAudit,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  // forms state
  const [pointMember, setPointMember] = useState("");
  const [points, setPoints] = useState("5");
  const [reason, setReason] = useState("");
  const [attMember, setAttMember] = useState("");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [txType, setTxType] = useState("Entrée");
  const [txCat, setTxCat] = useState("Cotisation");
  const [txAmount, setTxAmount] = useState("");
  const [txDesc, setTxDesc] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annFile, setAnnFile] = useState<File | null>(null);
  const [annFileInputKey, setAnnFileInputKey] = useState(0);
  const [elecTitle, setElecTitle] = useState("");
  const [elecCand, setElecCand] = useState("");

  const run = useMutation({
    mutationFn: async (fn: () => Promise<void>) => fn(),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Action impossible"),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Vérification des droits…</p>;
  if (!canOpen)
    return (
      <div className="surface-card p-6">
        <h1 className="text-xl font-bold">Accès réservé</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ce centre est réservé au bureau et aux pôles habilités du club.
        </p>
      </div>
    );

  return (
    <div className="space-y-5">
      <PageHeading title="Administration" icon={ShieldCheck} />

      {perms.canManagePoints && (
      <section className="surface-card space-y-3 p-4">
        <h2 className="text-base font-semibold">Attribuer des points</h2>
        <MemberSelect value={pointMember} onChange={setPointMember} members={members} />
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="pts">Points</Label>
            <Input id="pts" type="number" value={points} onChange={(e) => setPoints(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="motif">Motif</Label>
            <Input id="motif" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
        <Button
          disabled={!pointMember || run.isPending}
          onClick={() =>
            run.mutate(async () => {
              const { error } = await supabase.from("point_events").insert({
                member_id: pointMember,
                points: Number(points) || 0,
                reason,
                created_by: userId,
              });
              if (error) throw error;
              await logAudit("Attribution de points", `${points} pts — ${reason}`, userId!);
              setReason("");
              qc.invalidateQueries();
              toast.success("Points attribués");
            })
          }
        >
          Enregistrer
        </Button>
      </section>
      )}

      {perms.canManagePoints && (
      <section className="surface-card space-y-3 p-4">
        <h2 className="text-base font-semibold">Marquer une présence</h2>
        <MemberSelect value={attMember} onChange={setAttMember} members={members} />
        <div className="space-y-1.5">
          <Label htmlFor="date">Date de séance</Label>
          <Input id="date" type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
        </div>
        <Button
          disabled={!attMember || run.isPending}
          onClick={() =>
            run.mutate(async () => {
              const { error } = await supabase.from("attendance").insert({
                member_id: attMember,
                session_date: attDate,
                status: "present",
                created_by: userId,
              });
              if (error) throw error;
              await logAudit("Présence enregistrée", attDate, userId!);
              qc.invalidateQueries();
              toast.success("Présence enregistrée");
            })
          }
        >
          Enregistrer la présence
        </Button>
      </section>
      )}

      {perms.canFinance && (
      <section className="surface-card space-y-3 p-4">
        <h2 className="text-base font-semibold">Nouvelle transaction</h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={txType} onValueChange={setTxType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Entrée">Entrée</SelectItem>
                <SelectItem value="Dépense">Dépense</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Catégorie</Label>
            <Select value={txCat} onValueChange={setTxCat}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="montant">Montant (FCFA)</Label>
          <Input id="montant" type="number" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="desc">Description</Label>
          <Input id="desc" value={txDesc} onChange={(e) => setTxDesc(e.target.value)} />
        </div>
        <Button
          disabled={run.isPending}
          onClick={() =>
            run.mutate(async () => {
              const { error } = await supabase.from("transactions").insert({
                type: txType,
                categorie: txCat,
                montant: Number(txAmount) || 0,
                description: txDesc,
                created_by: userId,
              });
              if (error) throw error;
              await logAudit("Transaction", `${txType} ${txAmount} FCFA`, userId!);
              setTxAmount("");
              setTxDesc("");
              qc.invalidateQueries();
              toast.success("Transaction enregistrée");
            })
          }
        >
          Enregistrer
        </Button>
      </section>
      )}

      {perms.canAnnounce && (
      <section className="surface-card space-y-3 p-4">
        <h2 className="text-base font-semibold">Publier une annonce</h2>
        <div className="space-y-1.5">
          <Label htmlFor="titre">Titre</Label>
          <Input id="titre" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contenu">Contenu</Label>
          <Textarea id="contenu" rows={4} value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-ann-file">Pièce jointe (facultative, 25 Mo maximum)</Label>
          <Input
            key={annFileInputKey}
            id="admin-ann-file"
            type="file"
            accept={ATTACHMENT_ACCEPT}
            onChange={(e) => setAnnFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <Button
          disabled={!annTitle.trim() || run.isPending}
          onClick={() =>
            run.mutate(async () => {
              let attachmentPath: string | null = null;
              try {
                if (annFile)
                  attachmentPath = await uploadAttachment("announcements", userId!, annFile);
                const { error } = await supabase.from("announcements").insert({
                  title: annTitle.trim(),
                  content: annBody.trim(),
                  published_by: userId,
                  attachment_path: attachmentPath,
                  attachment_name: annFile?.name ?? null,
                  attachment_type: annFile?.type || null,
                });
                if (error) throw error;
              } catch (error) {
                if (attachmentPath)
                  await supabase.storage.from("announcements").remove([attachmentPath]);
                throw error;
              }
              await logAudit("Annonce publiée", annTitle.trim(), userId!);
              setAnnTitle("");
              setAnnBody("");
              setAnnFile(null);
              setAnnFileInputKey((key) => key + 1);
              qc.invalidateQueries();
              toast.success("Annonce publiée");
            })
          }
        >
          Publier
        </Button>
      </section>
      )}

      {perms.isBoard && (
      <section className="surface-card space-y-3 p-4">
        <h2 className="text-base font-semibold">Créer une élection</h2>
        <div className="space-y-1.5">
          <Label htmlFor="elec">Intitulé</Label>
          <Input id="elec" value={elecTitle} onChange={(e) => setElecTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cand">Premier candidat</Label>
          <Input id="cand" value={elecCand} onChange={(e) => setElecCand(e.target.value)} />
        </div>
        <Button
          disabled={!elecTitle.trim() || !elecCand.trim() || run.isPending}
          onClick={() =>
            run.mutate(async () => {
              const { data, error } = await supabase
                .from("elections")
                .insert({ titre: elecTitle.trim(), active: true })
                .select("id")
                .single();
              if (error) throw error;
              const { error: cErr } = await supabase
                .from("candidates")
                .insert({ election_id: data.id, nom: elecCand.trim() });
              if (cErr) throw cErr;
              await logAudit("Élection créée", elecTitle.trim(), userId!, {
                module: "Élections",
                newValue: elecTitle.trim(),
              });
              setElecTitle("");
              setElecCand("");
              qc.invalidateQueries();
              toast.success("Élection créée");
            })
          }
        >
          Créer
        </Button>
      </section>
      )}

      {perms.canAudit && (
      <section className="surface-card p-4">
        <h2 className="text-base font-semibold">Journal d&apos;audit</h2>
        <ul className="mt-3 space-y-2">
          {audit.map((a) => (
            <li key={a.id} className="rounded-xl bg-muted px-3 py-2 text-sm">
              <p className="font-medium">
                {a.action}
                <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                  {a.module}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">
                {a.target} · {formatDate(a.created_at)}
              </p>
              {(a.old_value || a.new_value) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {a.old_value ?? "—"} → {a.new_value ?? "—"}
                </p>
              )}
            </li>
          ))}
          {!audit.length && <p className="text-sm text-muted-foreground">Aucune action enregistrée.</p>}
        </ul>
      </section>
      )}
    </div>
  );
}

function MemberSelect({
  value,
  onChange,
  members,
}: {
  value: string;
  onChange: (v: string) => void;
  members: Profile[];
}) {
  return (
    <div className="space-y-1.5">
      <Label>Membre</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder="Choisir un membre" /></SelectTrigger>
        <SelectContent>
          {members.map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {fullName(m)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
