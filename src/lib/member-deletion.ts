export function canPermanentlyDeleteMember({
  isPresident,
  actorId,
  targetId,
  targetRoles,
}: {
  isPresident: boolean;
  actorId: string;
  targetId: string;
  targetRoles: string[];
}) {
  return (
    isPresident &&
    actorId !== targetId &&
    !targetRoles.some((role) => role === "president" || role === "admin")
  );
}
