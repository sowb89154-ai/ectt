import { expect, it } from "vitest";
import { BOARD_DUES_AMOUNT, boardDuesStatus, currentPeriod, duesMetrics } from "./board-dues";
it("board members owe 1000 FCFA per month", () => expect(BOARD_DUES_AMOUNT).toBe(1000));
it("period is the calendar month", () => expect(currentPeriod(new Date("2026-11-30T23:00:00Z"))).toBe("2026-11"));
it("counts unpaid months only after the first recorded payment", () => {
  const status = boardDuesStatus(["2026-09", "2026-10"], "2026-12");
  expect(status.debts).toBe(2);
  expect(status.upToDate).toBe(false);
  expect(boardDuesStatus([], "2026-12").debts).toBe(0);
});
it("counts each distinct future month as paid in advance", () => {
  expect(boardDuesStatus(["2026-12", "2027-01", "2027-02", "2027-02"], "2026-12").advance).toBe(2);
});
it("is up to date when every month since the first payment is paid", () => {
  const status = boardDuesStatus(["2026-11", "2026-12", "2027-01"], "2026-12");
  expect(status.upToDate).toBe(true);
  expect(status.debts).toBe(0);
  expect(status.advance).toBe(1);
});
it("counts the months viewed separately from payments", () => {
  expect(duesMetrics([{ event_type: "month_viewed", montant: 0 }, { event_type: "month_viewed", montant: 0 }, { event_type: "payment_marked", montant: 1000 }]).views).toBe(2);
});
it("measures marked payments and amounts collected", () => {
  const metrics = duesMetrics([{ event_type: "payment_marked", montant: 1000 }, { event_type: "payment_marked", montant: 1000 }]);
  expect(metrics.marked).toBe(2);
  expect(metrics.collected).toBe(2000);
});
it("cancellation removes the amount but preserves payment history", () => {
  const metrics = duesMetrics([{ event_type: "payment_marked", montant: 1000 }, { event_type: "payment_cancelled", montant: 1000 }]);
  expect(metrics.collected).toBe(0);
  expect(metrics.marked).toBe(1);
  expect(metrics.cancelled).toBe(1);
});
