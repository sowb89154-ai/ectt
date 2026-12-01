import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  canPermanentlyDeleteMember,
  isGeneralSecretaryFonction,
} from "@/lib/member-deletion";

const STORAGE_BUCKETS = ["avatars", "stories", "messages", "announcements", "resources"] as const;

export const permanentlyDeleteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ memberId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [
      { data: actorRoles, error: actorError },
      { data: actorProfile, error: actorProfileError },
      { data: actorBoardRoles, error: actorBoardError },
    ] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("profiles").select("active").eq("id", userId).single(),
      supabase
        .from("board_members")
        .select("fonction")
        .eq("user_id", userId)
        .eq("active", true),
    ]);
    if (actorError || actorProfileError || actorBoardError || !actorProfile) {
      throw new Error("Impossible de vérifier vos droits.");
    }

    const isPresident = actorRoles.some(
      ({ role }) => role === "president" || role === "admin",
    );
    const isGeneralSecretary =
      actorProfile.active &&
      actorBoardRoles.some(({ fonction }) => isGeneralSecretaryFonction(fonction));
    if (!isPresident && !isGeneralSecretary) {
      throw new Error("Action réservée au président ou au secrétariat général.");
    }

    const [
      { data: target, error: targetError },
      { data: targetRoles, error: rolesError },
      { data: targetBoardRoles, error: boardRolesError },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, prenom, nom, fonction")
        .eq("id", data.memberId)
        .single(),
      supabase.from("user_roles").select("role").eq("user_id", data.memberId),
      supabase.from("board_members").select("fonction").eq("user_id", data.memberId),
    ]);
    if (targetError || !target) throw new Error("Ce membre n'existe plus.");
    if (rolesError || boardRolesError) {
      throw new Error("Impossible de vérifier le rôle de ce membre.");
    }
    if (
      !canPermanentlyDeleteMember({
        isPresident,
        isGeneralSecretary,
        actorId: userId,
        targetId: data.memberId,
        targetRoles: targetRoles.map(({ role }) => role),
        targetFonctions: [target.fonction, ...targetBoardRoles.map(({ fonction }) => fonction)],
      })
    ) {
      throw new Error("Ce compte ne peut pas être supprimé.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const historyCleanup = await Promise.all([
      supabaseAdmin
        .from("announcements")
        .update({ published_by: null })
        .eq("published_by", data.memberId),
      supabaseAdmin
        .from("attendance")
        .update({ created_by: null })
        .eq("created_by", data.memberId),
      supabaseAdmin
        .from("audit_logs")
        .update({ actor_id: null })
        .eq("actor_id", data.memberId),
      supabaseAdmin
        .from("point_events")
        .update({ created_by: null })
        .eq("created_by", data.memberId),
      supabaseAdmin
        .from("resources")
        .update({ created_by: null })
        .eq("created_by", data.memberId),
      supabaseAdmin
        .from("sessions")
        .update({ created_by: null })
        .eq("created_by", data.memberId),
      supabaseAdmin
        .from("transactions")
        .update({ created_by: null })
        .eq("created_by", data.memberId),
    ]);
    if (historyCleanup.some(({ error }) => error)) {
      throw new Error("La conservation de l’historique du membre a échoué.");
    }

    const { error: boardError } = await supabaseAdmin
      .from("board_members")
      .delete()
      .eq("user_id", data.memberId);
    if (boardError) throw new Error("La suppression du membre du bureau a échoué.");

    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(data.memberId);
    if (deleteError) {
      console.error("Member deletion failed", deleteError.message);
      throw new Error("La suppression définitive a échoué. Réessayez.");
    }

    for (const bucket of STORAGE_BUCKETS) {
      const { data: files, error: listError } = await supabaseAdmin.storage
        .from(bucket)
        .list(data.memberId, { limit: 1000 });
      if (listError || !files?.length) continue;
      const paths = files
        .filter((file) => file.name !== ".emptyFolderPlaceholder")
        .map((file) => `${data.memberId}/${file.name}`);
      if (paths.length) {
        const { error } = await supabaseAdmin.storage.from(bucket).remove(paths);
        if (error) console.error(`Storage cleanup failed for ${bucket}`, error.message);
      }
    }

    await supabaseAdmin.from("audit_logs").insert({
      action: "Membre supprimé définitivement",
      target: `${target.prenom} ${target.nom}`.trim(),
      actor_id: userId,
      module: "Membres",
      old_value: target.id,
    });

    return { success: true };
  });
