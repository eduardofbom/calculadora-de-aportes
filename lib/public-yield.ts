import type { PublicDistributionHistory } from "./public-distributions.ts";
import type { PublicMarketReference, PublicPriceHistory, PublicPricePoint } from "./public-market.ts";
import { isPublicReferenceDate } from "./public-rankings.ts";

export interface PublicYieldPoint {
  date: string;
  amount: number | null;
  ratio: number | null;
}

export interface PublicDividendYield extends PublicMarketReference {
  value: number | null;
  closeDate: string | null;
  coverage: "complete" | "partial" | "unavailable";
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

function yieldRatio(amount: number | null, cents: number | null | undefined) {
  if (amount === null || !cents || cents <= 0) return null;
  const ratio = amount / (cents / 100);
  return Number.isFinite(ratio) ? ratio : null;
}

export function currentDividendYield(
  distributions: PublicDistributionHistory | null,
  prices: PublicPriceHistory | null,
  asOf: string,
): PublicDividendYield | null {
  if (!distributions && !prices) return null;
  const amount = eligibleSum(distributions, asOf);
  let close: PublicPricePoint | undefined;
  for (const point of prices?.points ?? []) {
    if (point.date > asOf) break;
    if (point.closeCents && point.closeCents > 0) close = point;
  }
  const sources = new Set([distributions?.source, prices?.source].filter(Boolean));
  return {
    value: yieldRatio(amount, close?.closeCents),
    source: [...sources].join(" · "),
    referenceDate: asOf,
    closeDate: close?.date ?? null,
    coverage: amount !== null ? "complete" : distributions ? "partial" : "unavailable",
  };
}

export function yieldSeries(
  frequency: "monthly" | "annual",
  sessions: readonly string[],
  distributions: PublicDistributionHistory | null,
  prices: PublicPriceHistory | null,
): PublicYieldPoint[] {
  if (!Array.isArray(sessions)) return [];
  const annual = frequency === "annual";
  let previousMonth: number | undefined;
  for (const date of sessions) {
    if (!isPublicReferenceDate(date)) return [];
    const session = new Date(date);
    if (annual && session.getUTCMonth() !== 11) return [];
    const month = session.getUTCFullYear() * 12 + session.getUTCMonth();
    if (previousMonth !== undefined && month !== previousMonth + (annual ? 12 : 1)) return [];
    previousMonth = month;
  }
  const closes = new Map(prices?.points.map(({ date, closeCents }) => [date, closeCents]));
  return sessions.map((date) => {
    const amount = eligibleSum(distributions, date, annual ? 5 : 1);
    return { date, amount, ratio: yieldRatio(amount, closes.get(date)) };
  });
}
