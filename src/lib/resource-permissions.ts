const PEDAGOGIE = "Pédagogique";
const DIRECTION = "Direction & Stratégie";

/** Tout membre actif peut proposer une ressource, qui reste en attente par défaut. */
export function canProposeResources(active: boolean) {
  return active;
}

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
