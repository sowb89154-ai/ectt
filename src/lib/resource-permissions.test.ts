import { describe, expect, it } from "vitest";
import {
  canPublishResourcesDirectly,
  canValidateResources,
} from "./resource-permissions";

describe("droits des ressources", () => {
  it("publie directement uniquement pour Pédagogique et le président", () => {
    expect(canPublishResourcesDirectly("Pédagogique", false)).toBe(true);
    expect(canPublishResourcesDirectly(null, true)).toBe(true);
    expect(canPublishResourcesDirectly("Direction & Stratégie", false)).toBe(false);
    expect(canPublishResourcesDirectly("Communication & Relations", false)).toBe(false);
    expect(canPublishResourcesDirectly(null, false)).toBe(false);
  });

  it("autorise Pédagogique, Direction et le président à valider, mais pas les autres membres", () => {
    expect(canValidateResources("Pédagogique", false)).toBe(true);
    expect(canValidateResources("Direction & Stratégie", false)).toBe(true);
    expect(canValidateResources(null, true)).toBe(true);
    expect(canValidateResources("Communication & Relations", false)).toBe(false);
    expect(canValidateResources(null, false)).toBe(false);
  });
});
