import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Pencil, Search, Trash2, UserMinus, UserPlus, Users, X } from "lucide-react";
import { PageHeading } from "@/components/PageHeading";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { permanentlyDeleteMember } from "@/lib/members.functions";
import {
  canPermanentlyDeleteMember,
  canSecretaryManageMember,
  isProtectedLeadership,
} from "@/lib/member-deletion";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  fullName,
  logAudit,
  useDepartments,
  usePermissions,
  type Profile,
} from "@/lib/ectt";
import { MemberAvatar } from "@/components/MemberAvatar";

export const Route = createFileRoute("/membres/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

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
  const perms = usePermissions();
  const qc = useQueryClient();
  const deleteMember = useServerFn(permanentlyDeleteMember);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const { data: departments = [] } = useDepartments();

  const { data: members = [], isLoading, isError } = useQuery({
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

  const { data: boardRoles = [] } = useQuery({
    queryKey: ["all-roles"],
    enabled: perms.isBoard,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role");
      if (error) throw error;
      return data as { user_id: string; role: string }[];
    },
  });

  const rolesOf = (id: string) =>
    boardRoles.filter((r) => r.user_id === id).map((r) => r.role);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["members"] });
    qc.invalidateQueries({ queryKey: ["all-roles"] });
    qc.invalidateQueries({ queryKey: ["board-members"] });
  };

  const save = useMutation({
    mutationFn: async (p: {
      id: string;
      prenom: string;
      nom: string;
      fonction: string;
      department_id: string;
    }) => {
      const target = members.find((member) => member.id === p.id);
      if (perms.isGeneralSecretary && !perms.isPresident) {
        if (
          !target ||
          !canSecretaryManageMember({
            actorId: perms.userId ?? "",
            targetId: p.id,
            targetRoles: rolesOf(p.id),
            targetFonctions: [target.fonction],
          })
        ) {
          throw new Error("Vous ne pouvez pas modifier ce compte.");
        }
        if (isProtectedLeadership([], [p.fonction])) {
          throw new Error("Vous ne pouvez pas attribuer une fonction de présidence.");
        }
      }
      const pole =
        departments.find((d) => d.id === p.department_id)?.nom ?? "Sans pôle";
      const { error } = await supabase
        .from("profiles")
        .update({
          prenom: p.prenom.trim(),
          nom: p.nom.trim(),
          fonction: p.fonction.trim() || "Membre",
          department_id: p.department_id || null,
          pole,
        })
        .eq("id", p.id);
      if (error) throw error;
      if (perms.userId)
        await logAudit("Membre modifié", `${p.prenom} ${p.nom}`, perms.userId, {
          module: "Membres",
          newValue: `${p.fonction || "Membre"} · ${pole}`,
        });
    },
    onSuccess: () => {
      toast.success("Membre mis à jour");
      setEditing(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleBoard = useMutation({
    mutationFn: async (m: Profile) => {
      const isBoardMember = m.is_board || rolesOf(m.id).includes("bureau");
      if (perms.isGeneralSecretary && !perms.isPresident) {
        if (
          isBoardMember ||
          !canSecretaryManageMember({
            actorId: perms.userId ?? "",
            targetId: m.id,
            targetRoles: rolesOf(m.id),
            targetFonctions: [m.fonction],
          })
        ) {
          throw new Error("Vous pouvez uniquement ajouter un membre ordinaire au bureau.");
        }
      }
      if (isBoardMember) {
        const { error } = await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", m.id)
          .eq("role", "bureau");
        if (error) throw error;
        const { error: e2 } = await supabase
          .from("board_members")
          .update({ active: false })
          .eq("user_id", m.id);
        if (e2) throw e2;
      } else {
        const { error } = await supabase
          .from("user_roles")
          .insert({ user_id: m.id, role: "bureau" });
        if (error) throw error;
        const { error: e2 } = await supabase.from("board_members").insert({
          user_id: m.id,
          prenom: m.prenom,
          nom: m.nom,
          email: "—",
          telephone: "—",
          fonction: m.fonction || "Membre du bureau",
          department_id: m.department_id,
        });
        if (e2) throw e2;
      }
      if (perms.userId)
        await logAudit(
          isBoardMember ? "Retrait du bureau" : "Ajout au bureau",
          fullName(m),
          perms.userId,
          { module: "Bureau" },
        );
    },
    onSuccess: () => {
      toast.success("Composition du bureau mise à jour");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleActive = useMutation({
    mutationFn: async (m: Profile) => {
      const { error } = await supabase
        .from("profiles")
        .update({ active: !m.active })
        .eq("id", m.id);
      if (error) throw error;
      if (perms.userId)
        await logAudit(
          m.active ? "Membre retiré du club" : "Membre réintégré",
          fullName(m),
          perms.userId,
          {
            module: "Membres",
            oldValue: m.active ? "Actif" : "Inactif",
            newValue: m.active ? "Inactif" : "Actif",
          },
        );
    },
    onSuccess: () => {
      toast.success("Statut du membre mis à jour");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (memberId: string) => deleteMember({ data: { memberId } }),
    onSuccess: () => {
      toast.success("Membre supprimé définitivement");
      invalidate();
      qc.invalidateQueries({ queryKey: ["members"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = members.filter((m) =>
    `${m.prenom} ${m.nom} ${m.pole}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <PageHeading title="Membres" icon={Users} />
      {perms.canManageBoard && (
        <p className="text-xs text-muted-foreground">
          En tant que président, vous pouvez modifier une fiche, gérer le bureau,
          désactiver un compte ou supprimer définitivement un membre.
        </p>
      )}
      {!perms.canManageBoard && perms.isGeneralSecretary && (
        <p className="text-xs text-muted-foreground">
          Vous pouvez modifier un membre, l’ajouter au bureau ou le supprimer
          définitivement. Le président et la vice-présidente restent protégés.
        </p>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Rechercher un membre ou un pôle"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}
      {isError && (
        <p className="text-sm text-destructive">
          Impossible de charger l'annuaire. Vérifiez votre connexion.
        </p>
      )}

      <ul className="grid items-start gap-3 xl:grid-cols-2">
        {filtered.map((m) => {
          const roles = rolesOf(m.id);
          const inBoard =
            m.is_board || roles.includes("bureau") || roles.includes("president");
          const secretaryCanManage =
            perms.isGeneralSecretary &&
            canSecretaryManageMember({
              actorId: perms.userId ?? "",
              targetId: m.id,
              targetRoles: roles,
              targetFonctions: [m.fonction],
            });
          const canManage = perms.canManageBoard || secretaryCanManage;
          const canDelete = canPermanentlyDeleteMember({
            isPresident: perms.isPresident,
            isGeneralSecretary: perms.isGeneralSecretary,
            actorId: perms.userId ?? "",
            targetId: m.id,
            targetRoles: roles,
            targetFonctions: [m.fonction],
          });
          return (
            <li key={m.id} className="surface-card list-card p-4">
              <Link
                to="/membres/$memberId"
                params={{ memberId: m.id }}
                className="flex items-center gap-3 rounded-lg transition-colors hover:bg-accent/50"
                aria-label={`Voir le profil de ${fullName(m)}`}
              >
                <MemberAvatar photoUrl={m.photo_url} name={fullName(m)} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                    {fullName(m)}
                    {inBoard && <Crown className="size-3.5 shrink-0 text-gold" />}
                  </p>
                  {inBoard && (
                    <p className="truncate text-xs font-medium text-primary">
                      {m.fonction || "Membre du bureau"}
                    </p>
                  )}
                  <p className="truncate text-xs text-muted-foreground">
                    {m.pole} · {m.active ? "actif" : "inactif"}
                  </p>
                </div>
                {!m.is_board && (
                  <div className="text-right">
                    <p className="text-sm font-semibold">{m.points} pts</p>
                    <p className="mt-1 rounded-full bg-gold px-2 py-0.5 text-xs text-gold-foreground">{m.badge}</p>
                  </div>
                )}
              </Link>

              {canManage && (
                <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(editing === m.id ? null : m.id)}
                  >
                    {editing === m.id ? (
                      <X className="size-4" />
                    ) : (
                      <Pencil className="size-4" />
                    )}
                    {editing === m.id ? "Fermer" : "Modifier"}
                  </Button>
                  {((perms.canManageBoard && !roles.includes("president")) ||
                    (secretaryCanManage && !inBoard)) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={toggleBoard.isPending}
                      onClick={() => toggleBoard.mutate(m)}
                    >
                      {inBoard ? (
                        <UserMinus className="size-4" />
                      ) : (
                        <UserPlus className="size-4" />
                      )}
                      {inBoard ? "Retirer du bureau" : "Ajouter au bureau"}
                    </Button>
                  )}
                  {perms.canManageBoard && m.id !== perms.userId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={toggleActive.isPending}
                      onClick={() => toggleActive.mutate(m)}
                    >
                      <UserMinus className="size-4 text-destructive" />
                      {m.active ? "Retirer du club" : "Réintégrer"}
                    </Button>
                  )}
                  {canDelete && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          disabled={remove.isPending}
                        >
                          <Trash2 className="size-4" />
                          Supprimer
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            Supprimer définitivement {fullName(m)} ?
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            Cette action est irréversible. Le compte, ses messages, ses stories
                            et ses fichiers personnels seront supprimés. L’historique financier
                            nécessaire à la trésorerie sera conservé.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={() => remove.mutate(m.id)}
                          >
                            Supprimer définitivement
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              )}

              {canManage && editing === m.id && (
                <EditMember
                  member={m}
                  departments={departments}
                  pending={save.isPending}
                  restrictLeadership={perms.isGeneralSecretary && !perms.isPresident}
                  onSave={(v) => save.mutate({ id: m.id, ...v })}
                />
              )}
            </li>
          );
        })}
        {!isLoading && !filtered.length && (
          <p className="text-sm text-muted-foreground">Aucun membre trouvé.</p>
        )}
      </ul>
    </div>
  );
}

function EditMember({
  member,
  departments,
  pending,
  restrictLeadership,
  onSave,
}: {
  member: Profile;
  departments: { id: string; nom: string }[];
  pending: boolean;
  restrictLeadership: boolean;
  onSave: (v: {
    prenom: string;
    nom: string;
    fonction: string;
    department_id: string;
  }) => void;
}) {
  const [form, setForm] = useState({
    prenom: member.prenom,
    nom: member.nom,
    fonction: member.fonction ?? "",
    department_id: member.department_id ?? "",
  });
  const assignsLeadership =
    restrictLeadership && isProtectedLeadership([], [form.fonction]);

  return (
    <div className="mt-2 space-y-2 rounded-xl border border-border p-3">
      <div className="grid gap-2 md:grid-cols-2">
        <Input
          placeholder="Prénom"
          value={form.prenom}
          onChange={(e) => setForm({ ...form, prenom: e.target.value })}
        />
        <Input
          placeholder="Nom"
          value={form.nom}
          onChange={(e) => setForm({ ...form, nom: e.target.value })}
        />
        <Input
          placeholder="Fonction"
          value={form.fonction}
          onChange={(e) => setForm({ ...form, fonction: e.target.value })}
        />
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={form.department_id}
          onChange={(e) => setForm({ ...form, department_id: e.target.value })}
        >
          <option value="">Sans pôle</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nom}
            </option>
          ))}
        </select>
      </div>
      {assignsLeadership && (
        <p className="text-xs text-destructive">
          Le secrétariat général ne peut pas attribuer une fonction de présidence.
        </p>
      )}
      <Button
        size="sm"
        disabled={
          pending || !form.prenom.trim() || !form.nom.trim() || assignsLeadership
        }
        onClick={() => onSave(form)}
      >
        Enregistrer
      </Button>
    </div>
  );
}
