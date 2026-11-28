export const BOARD_DUES_AMOUNT = 1000;
export const BOARD_DUES_CATEGORY = "Cotisation bureau";
export function duesMetrics(events: { event_type: string; montant: number }[]) {
  const marked = events.filter((e) => e.event_type === "payment_marked");
  const cancelled = events.filter((e) => e.event_type === "payment_cancelled");
  return {
    views: events.filter((e) => e.event_type === "month_viewed").length,
    marked: marked.length,
    cancelled: cancelled.length,
    collected: marked.reduce((sum, e) => sum + e.montant, 0) - cancelled.reduce((sum, e) => sum + e.montant, 0),
  };
}
/** Mois au format AAAA-MM (UTC, Bamako). */
export const currentPeriod = (d = new Date()) => d.toISOString().slice(0, 7);
export const periodLabel = (p: string) => {
  const [y, m] = p.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, 1)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
};
