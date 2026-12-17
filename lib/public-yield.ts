import type { PublicDistributionHistory } from "./public-distributions.ts";
import type { PublicPriceHistory } from "./public-market.ts";
import { isPublicReferenceDate } from "./public-rankings.ts";

export interface PublicYieldPoint {
  date: string;
  amount: number | null;
  ratio: number | null;
}

/** Requires distributions normalized for the asset class. */
export function eligibleSum(history: PublicDistributionHistory | null | undefined, end: string, years = 1) {
  if (!history || history.coverage.status !== "complete" || !isPublicReferenceDate(end)) return null;
  const start = new Date(end);
  const month = start.getUTCMonth();
  start.setUTCFullYear(start.getUTCFullYear() - years);
  if (start.getUTCMonth() !== month) start.setUTCDate(0);
  start.setUTCDate(start.getUTCDate() + 1);
  const from = start.toISOString().slice(0, 10);
  if (history.coverage.from > from || history.coverage.through < end) return null;

  let sum = 0;
  for (const event of history.events) {
    if (event.type !== "amortization" && event.paymentDate >= from && event.paymentDate <= end) {
      sum += event.grossAmountBrlPerUnit;
    }
  }
  return Number.isFinite(sum) ? sum : null;
}

export function monthlyYield(
  sessions: readonly string[],
  distributions: PublicDistributionHistory | null,
  prices: PublicPriceHistory | null,
): PublicYieldPoint[] {
  if (!Array.isArray(sessions)) return [];
  let previousMonth: number | undefined;
  for (const date of sessions) {
    if (!isPublicReferenceDate(date)) return [];
    const session = new Date(date);
    const month = session.getUTCFullYear() * 12 + session.getUTCMonth();
    if (previousMonth !== undefined && month !== previousMonth + 1) return [];
    previousMonth = month;
  }
  const closes = new Map(prices?.points.map(({ date, closeCents }) => [date, closeCents]));
  return sessions.map((date) => {
    const amount = eligibleSum(distributions, date);
    const cents = closes.get(date);
    const ratio = amount !== null && cents && cents > 0 ? amount / (cents / 100) : null;
    return { date, amount, ratio: Number.isFinite(ratio) ? ratio : null };
  });
}
