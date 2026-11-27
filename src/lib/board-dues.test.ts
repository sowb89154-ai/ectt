import { expect, it } from "vitest";
import { BOARD_DUES_AMOUNT, currentPeriod } from "./board-dues";
it("board members owe 1000 FCFA per month", () => expect(BOARD_DUES_AMOUNT).toBe(1000));
it("period is the calendar month", () => expect(currentPeriod(new Date("2026-11-30T23:00:00Z"))).toBe("2026-11"));
