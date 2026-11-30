import { describe, expect, it } from "vitest";
import { canPermanentlyDeleteMember } from "./member-deletion";

describe("suppression définitive d'un membre", () => {
  it("autorise le président à supprimer un autre membre ordinaire", () => {
    expect(
      canPermanentlyDeleteMember({
        isPresident: true,
        actorId: "president-id",
        targetId: "member-id",
        targetRoles: ["membre"],
      }),
    ).toBe(true);
  });

  it("refuse un utilisateur qui n'est pas président", () => {
    expect(
      canPermanentlyDeleteMember({
        isPresident: false,
        actorId: "board-id",
        targetId: "member-id",
        targetRoles: ["membre"],
      }),
    ).toBe(false);
  });

  it("refuse la suppression de son propre compte", () => {
    expect(
      canPermanentlyDeleteMember({
        isPresident: true,
        actorId: "president-id",
        targetId: "president-id",
        targetRoles: ["membre"],
      }),
    ).toBe(false);
  });

  it("protège les comptes président et administrateur", () => {
    for (const role of ["president", "admin"]) {
      expect(
        canPermanentlyDeleteMember({
          isPresident: true,
          actorId: "president-id",
          targetId: "other-id",
          targetRoles: [role],
        }),
      ).toBe(false);
    }
  });
});
