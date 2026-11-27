import { describe, expect, it } from "vitest";
import { parseTransactions, toCsv } from "./treasury-csv";

describe("treasury csv", () => {
  it("round-trips export to import", () => {
    const csv = toCsv([{ created_at: "2026-11-02T10:00:00Z", type: "Dépense", categorie: "Matériel", description: 'Craies; "blanches"', montant: 2500 }]);
    const { valid, errors } = parseTransactions(csv);
    expect(errors).toEqual([]);
    expect(valid[0]).toMatchObject({ type: "Dépense", montant: 2500, description: 'Craies; "blanches"' });
    expect(valid[0]?.created_at?.slice(0, 10)).toBe("2026-11-02");
  });
  it("rejects bad type and non-positive amounts", () => {
    const { valid, errors } = parseTransactions("type,montant\nCadeau,100\nEntree,0\nentrée,1 000");
    expect(valid).toHaveLength(1);
    expect(valid[0]?.montant).toBe(1000);
    expect(errors).toHaveLength(2);
  });
});
