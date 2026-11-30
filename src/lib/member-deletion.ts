export function normalizeFonction(fonction: string | null | undefined) {
  return (fonction ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isGeneralSecretaryFonction(fonction: string | null | undefined) {
  return normalizeFonction(fonction).includes("secretaire general");
}

export function isProtectedLeadership(
  roles: string[],
  fonctions: Array<string | null | undefined>,
) {
  return (
    roles.some((role) => role === "president" || role === "admin") ||
    fonctions.some((fonction) => normalizeFonction(fonction).includes("president"))
  );
}

export function canSecretaryManageMember({
  actorId,
  targetId,
  targetRoles,
  targetFonctions,
}: {
  actorId: string;
  targetId: string;
  targetRoles: string[];
  targetFonctions: Array<string | null | undefined>;
}) {
  return (
    actorId !== targetId &&
    !isProtectedLeadership(targetRoles, targetFonctions)
  );
}

export function canPermanentlyDeleteMember({
  isPresident,
  isGeneralSecretary = false,
  actorId,
  targetId,
  targetRoles,
  targetFonctions = [],
}: {
  isPresident: boolean;
  isGeneralSecretary?: boolean;
  actorId: string;
  targetId: string;
  targetRoles: string[];
  targetFonctions?: Array<string | null | undefined>;
}) {
  if (
    actorId === targetId ||
    targetRoles.some((role) => role === "president" || role === "admin")
  ) {
    return false;
  }

  return (
    isPresident ||
    (isGeneralSecretary &&
      canSecretaryManageMember({
        actorId,
        targetId,
        targetRoles,
        targetFonctions,
      }))
  );
}
