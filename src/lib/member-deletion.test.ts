import { describe, expect, it } from "vitest";
import {
  canPermanentlyDeleteMember,
  canSecretaryManageMember,
  isGeneralSecretaryFonction,
} from "./member-deletion";

const secretaryTarget = {
  actorId: "secretary-id",
  targetId: "member-id",
  targetRoles: ["membre"],
  targetFonctions: ["Membre"],
};

describe("reconnaissance du secrétariat général", () => {
  it("inclut le secrétaire général et le vice-secrétaire général", () => {
    expect(isGeneralSecretaryFonction("Secrétaire général")).toBe(true);
    expect(isGeneralSecretaryFonction("Vice - Secrétaire général")).toBe(true);
    expect(isGeneralSecretaryFonction("Secrétaire de communication")).toBe(false);
  });
});

describe("gestion d'un membre par un secrétaire général", () => {
  it("autorise la modification et l'ajout au bureau d'un membre ordinaire", () => {
    expect(canSecretaryManageMember(secretaryTarget)).toBe(true);
  });

  it("interdit toute transformation du président", () => {
    expect(
      canSecretaryManageMember({
        ...secretaryTarget,
        targetId: "president-id",
        targetRoles: ["president", "bureau"],
        targetFonctions: ["Président"],
      }),
    ).toBe(false);
  });

  it("interdit toute transformation de la vice-présidente", () => {
    expect(
      canSecretaryManageMember({
        ...secretaryTarget,
        targetId: "vice-president-id",
        targetRoles: ["bureau"],
        targetFonctions: ["Vice - Présidente"],
      }),
    ).toBe(false);
  });

  it("interdit au secrétaire général de se gérer lui-même", () => {
    expect(
      canSecretaryManageMember({ ...secretaryTarget, targetId: "secretary-id" }),
    ).toBe(false);
  });
});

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

  it("autorise un secrétaire général à supprimer un membre ordinaire", () => {
    expect(
      canPermanentlyDeleteMember({
        ...secretaryTarget,
        isPresident: false,
        isGeneralSecretary: true,
      }),
    ).toBe(true);
  });

  it("refuse un utilisateur qui n'est ni président ni secrétaire général", () => {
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

  it("empêche un secrétaire général de supprimer la vice-présidente", () => {
    expect(
      canPermanentlyDeleteMember({
        isPresident: false,
        isGeneralSecretary: true,
        actorId: "secretary-id",
        targetId: "vice-president-id",
        targetRoles: ["bureau"],
        targetFonctions: ["Vice - Présidente"],
      }),
    ).toBe(false);
  });

  it("empêche un secrétaire général de supprimer le président", () => {
    expect(
      canPermanentlyDeleteMember({
        isPresident: false,
        isGeneralSecretary: true,
        actorId: "secretary-id",
        targetId: "president-id",
        targetRoles: ["president", "bureau"],
        targetFonctions: ["Président"],
      }),
    ).toBe(false);
  });

  it("empêche un secrétaire général de supprimer son propre compte", () => {
    expect(
      canPermanentlyDeleteMember({
        isPresident: false,
        isGeneralSecretary: true,
        actorId: "secretary-id",
        targetId: "secretary-id",
        targetRoles: ["bureau"],
        targetFonctions: ["Secrétaire général"],
      }),
    ).toBe(false);
  });
});
