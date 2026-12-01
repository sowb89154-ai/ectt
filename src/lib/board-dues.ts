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
const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const periodIndex = (period: string) => {
  const [year, month] = period.split("-");
  return Number(year) * 12 + Number(month) - 1;
};

/** Dettes depuis le premier paiement et paiements strictement futurs. */
export function boardDuesStatus(paidPeriods: string[], current = currentPeriod()) {
  const paid = new Set(paidPeriods.filter((period) => PERIOD_PATTERN.test(period)));
  const now = periodIndex(current);
  const indexes = [...paid].map(periodIndex);
  const start = indexes.length ? Math.min(...indexes) : now + 1;
  const dueMonths = Math.max(0, now - start + 1);
  let paidDueMonths = 0;
  let advance = 0;
  for (const index of indexes) {
    if (index >= start && index <= now) paidDueMonths += 1;
    if (index > now) advance += 1;
  }
  const debts = dueMonths - paidDueMonths;
  return { debts, advance, upToDate: debts === 0 };
}

/** Mois au format AAAA-MM (UTC, Bamako). */
export const currentPeriod = (d = new Date()) => d.toISOString().slice(0, 7);
export const periodLabel = (p: string) => {
  const [y, m] = p.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, 1)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
};
