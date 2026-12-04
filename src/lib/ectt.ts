import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isGeneralSecretaryFonction } from "@/lib/member-deletion";
import {
  canProposeResources,
  canPublishResourcesDirectly,
  canValidateResources as hasResourceValidationAccess,
} from "@/lib/resource-permissions";

export const DIRECTION = "Direction & Stratégie";
export const PEDAGOGIE = "Pédagogique";
export const COMMUNICATION = "Communication & Relations";
export const ADMINISTRATION = "Administration";

export type Profile = {
  id: string;
  prenom: string;
  nom: string;
  photo_url: string | null;
  fonction: string;
  department_id: string | null;
  pole: string;
  points: number;
  badge: string;
  active: boolean;
  is_board: boolean;
  created_at: string;
};

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setLoading(false);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return { session, loading, userId: session?.user.id ?? null };
}

export function useProfile(userId: string | null) {
  return useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });
}

export function useDepartments() {
  return useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("departments")
        .select("*")
        .order("nom");
      if (error) throw error;
      return data;
    },
  });
}

export function useRoles(userId: string | null) {
  return useQuery({
    queryKey: ["roles", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId!);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as string);
    },
  });
}

/** RBAC : rôle + pôle + module */
export function usePermissions() {
  const { userId, loading } = useSession();
  const { data: profile, isLoading: p1 } = useProfile(userId);
  const { data: roles, isLoading: p2 } = useRoles(userId);
  const { data: departments } = useDepartments();

  const dept =
    departments?.find((d) => d.id === profile?.department_id)?.nom ?? null;
  const isPresident = !!roles?.some((r) => r === "president" || r === "admin");
  const isBoard = isPresident || !!roles?.some((r) => r === "bureau");
  const isGeneralSecretary =
    isBoard && !!profile?.active && isGeneralSecretaryFonction(profile.fonction);
  const inDept = (name: string) => isPresident || dept === name;

  return {
    userId,
    profile: profile ?? null,
    dept,
    roles: roles ?? [],
    isPresident,
    isBoard,
    isGeneralSecretary,
    inDept,
    canManageBoard: isPresident,
    canManagePoles: isPresident,
    canFinance: inDept(ADMINISTRATION),
    canViewFinance: inDept(ADMINISTRATION) || inDept(DIRECTION),
    canViewCashBalance: !!profile?.active && (isBoard || inDept(ADMINISTRATION) || inDept(DIRECTION)),
    canSuperviseFinance: inDept(DIRECTION),
    canAnnounce: inDept(COMMUNICATION) || inDept(DIRECTION),
    canProposeResources: canProposeResources(profile?.active ?? false),
    canTeach: canPublishResourcesDirectly(dept, isPresident),
    canManagePoints: inDept(PEDAGOGIE) || inDept(DIRECTION),
    canManageResources: canPublishResourcesDirectly(dept, isPresident),
    canValidateResources: hasResourceValidationAccess(dept, isPresident),
    canAudit: isPresident,
    loading: loading || p1 || p2,
  };
}

export function useIsAdmin(userId: string | null) {
  return useQuery({
    queryKey: ["is-admin", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId!);
      if (error) throw error;
      return (data ?? []).some(
        (r) => r.role === "admin" || r.role === "president",
      );
    },
  });
}

export const fcfa = (n: number) =>
  `${new Intl.NumberFormat("fr-FR").format(n)} FCFA`;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const fullName = (p: { prenom?: string | null; nom?: string | null }) =>
  `${p.prenom ?? ""} ${p.nom ?? ""}`.trim() || "Membre";

export const badgeFor = (points: number) =>
  points >= 50
    ? "Platinum"
    : points >= 30
      ? "Gold"
      : points >= 15
        ? "Silver"
        : points >= 5
          ? "Bronze"
          : "Débutant";

export async function logAudit(
  action: string,
  target: string,
  actorId: string,
  extra?: { module?: string; oldValue?: string | null; newValue?: string | null },
) {
  await supabase.from("audit_logs").insert({
    action,
    target,
    actor_id: actorId,
    module: extra?.module ?? "Général",
    old_value: extra?.oldValue ?? null,
    new_value: extra?.newValue ?? null,
  });
}
