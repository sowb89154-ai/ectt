import type { TxRow } from "./treasury-csv";

const n = (v: number) => new Intl.NumberFormat("fr-FR").format(v).replace(/[\u202F\u00A0]/g, " ") + " FCFA";

export async function buildTreasuryPdf(rows: TxRow[]): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF();
  const ent = rows.filter((t) => t.type === "Entrée").reduce((a, t) => a + t.montant, 0);
  const dep = rows.filter((t) => t.type !== "Entrée").reduce((a, t) => a + t.montant, 0);
  doc.setFillColor(30, 90, 58);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("ECTT - Rapport de trésorerie", 14, 13);
  doc.setFontSize(10);
  doc.text(`Édité le ${new Date().toLocaleDateString("fr-FR")}`, 14, 21);
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(11);
  doc.text(`Entrées : ${n(ent)}`, 14, 40);
  doc.text(`Dépenses : ${n(dep)}`, 80, 40);
  doc.text(`Solde : ${n(ent - dep)}`, 150, 40);
  autoTable(doc, {
    startY: 48,
    head: [["Date", "Type", "Catégorie", "Description", "Montant"]],
    body: rows.map((t) => [new Date(t.created_at).toLocaleDateString("fr-FR"), t.type, t.categorie, t.description, n(t.montant)]),
    headStyles: { fillColor: [30, 90, 58] },
    columnStyles: { 4: { halign: "right" } },
    styles: { fontSize: 9 },
  });
  return doc.output("blob");
}
