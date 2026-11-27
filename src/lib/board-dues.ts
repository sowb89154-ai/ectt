export const BOARD_DUES_AMOUNT = 1000;
export const BOARD_DUES_CATEGORY = "Cotisation bureau";
/** Mois au format AAAA-MM (UTC, Bamako). */
export const currentPeriod = (d = new Date()) => d.toISOString().slice(0, 7);
export const periodLabel = (p: string) => {
  const [y, m] = p.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, 1)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
};
