const PEDAGOGIE = "Pédagogique";
const DIRECTION = "Direction & Stratégie";

/** Le pôle Pédagogique publie sans validation ; le président conserve tous les droits. */
export function canPublishResourcesDirectly(
  department: string | null,
  isPresident: boolean,
) {
  return isPresident || department === PEDAGOGIE;
}

/** Pédagogique et Direction peuvent valider les ressources en attente. */
export function canValidateResources(
  department: string | null,
  isPresident: boolean,
) {
  return (
    canPublishResourcesDirectly(department, isPresident) ||
    department === DIRECTION
  );
}
