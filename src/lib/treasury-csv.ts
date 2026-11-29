export type TxRow = { created_at: string; type: string; categorie: string; description: string; montant: number };
export type ParsedTx = { created_at?: string; type: string; categorie: string; description: string; montant: number };

const HEADERS = ["date", "type", "categorie", "description", "montant"];

const esc = (v: string | number) => {
  let s = String(v);
  // Neutralise les formules de tableur (=, +, -, @, tab, CR) dans les cellules texte.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV séparé par « ; » (compatible Excel FR). */
export function toCsv(rows: TxRow[]): string {
  const lines = rows.map((t) =>
    [t.created_at.slice(0, 10), t.type, t.categorie, t.description, t.montant].map(esc).join(";"),
  );
  return "\uFEFF" + [HEADERS.join(";"), ...lines].join("\r\n");
}

/** Analyse un CSV (« ; » ou « , »), gère guillemets et retours à la ligne. */
export function parseGrid(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const norm = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function parseTransactions(text: string): { valid: ParsedTx[]; errors: string[] } {
  const grid = parseGrid(text);
  const errors: string[] = [];
  const valid: ParsedTx[] = [];
  if (!grid.length) return { valid, errors: ["Fichier vide."] };
  const head = grid[0]!.map(norm);
  const idx = (k: string) => head.indexOf(k);
  const iType = idx("type"), iMont = idx("montant");
  if (iType < 0 || iMont < 0) return { valid, errors: ["Colonnes « type » et « montant » obligatoires."] };
  grid.slice(1).forEach((r, n) => {
    const line = n + 2;
    const t = norm(r[iType] ?? "");
    const type = t.startsWith("entree") ? "Entrée" : t.startsWith("depense") ? "Dépense" : null;
    const montant = Number((r[iMont] ?? "").replace(/[\s\u00A0]/g, "").replace(",", "."));
    if (!type) return void errors.push(`Ligne ${line} : type invalide (Entrée ou Dépense).`);
    if (!Number.isFinite(montant) || montant <= 0) return void errors.push(`Ligne ${line} : montant invalide.`);
    const d = (r[idx("date")] ?? "").trim();
    let created_at: string | undefined;
    if (d) {
      const m = d.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      const iso = m ? `${m[3]}-${m[2]}-${m[1]}` : d;
      const date = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
      if (Number.isNaN(date.getTime())) return void errors.push(`Ligne ${line} : date invalide.`);
      created_at = date.toISOString();
    }
    valid.push({
      ...(created_at ? { created_at } : {}),
      type,
      montant: Math.round(montant),
      categorie: (r[idx("categorie")] ?? "").trim().slice(0, 60) || "Autre",
      description: (r[idx("description")] ?? "").trim().slice(0, 300),
    });
  });
  return { valid, errors };
}
