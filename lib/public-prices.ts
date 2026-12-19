import { isRecord } from "./calculator.ts";
import { anniversaryDate, isPublicReferenceDate } from "./public-dates.ts";
import type { PublicPriceAppreciation } from "./public-market.ts";

export interface PublicPricePoint {
  date: string;
  closeCents: number | null;
  comparableCents: number | null;
}

export interface PublicPriceHistory {
  source: string;
  referenceDate: string;
  period: { start: string; end: string };
  /** Expected sessions attested by the source for non-trading window boundaries. */
  comparisonSessions?: { asOf: string; initial: string; final: string };
  points: PublicPricePoint[];
}

function isCloseCents(value: unknown) {
  return value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
}

export function isPublicPriceHistory(value: unknown): value is PublicPriceHistory {
  if (!isRecord(value) || typeof value.source !== "string" || !value.source.trim()
    || !isPublicReferenceDate(value.referenceDate) || !isRecord(value.period)
    || !Array.isArray(value.points)) return false;

  const { start, end } = value.period;
  if (!isPublicReferenceDate(start) || !isPublicReferenceDate(end)
    || start > end || end > value.referenceDate) return false;

  const sessions = value.comparisonSessions;
  if (sessions !== undefined && (!isRecord(sessions) || !isPublicReferenceDate(sessions.asOf)
    || !isPublicReferenceDate(sessions.initial) || !isPublicReferenceDate(sessions.final))) return false;

  let previousDate = "";
  for (const point of value.points) {
    if (!isRecord(point) || !isPublicReferenceDate(point.date)
      || point.date < start || point.date > end || point.date <= previousDate
      || !isCloseCents(point.closeCents) || !isCloseCents(point.comparableCents)) return false;
    previousDate = point.date;
  }
  return true;
}

// Allow weekends and holiday closures, but never extrapolate beyond one calendar week.
const maxSessionGapMs = 7 * 24 * 60 * 60 * 1000;

export function calculatePriceAppreciation(history: PublicPriceHistory, asOf: string): PublicPriceAppreciation | null {
  const start = anniversaryDate(asOf, 1);
  const sessions = history.comparisonSessions;
  if (sessions && (sessions.asOf !== asOf
    || Date.parse(start) - Date.parse(sessions.initial) > maxSessionGapMs
    || Date.parse(asOf) - Date.parse(sessions.final) > maxSessionGapMs)) return null;
  if (history.period.start > start || history.period.end < asOf) return null;

  let initial: PublicPricePoint | undefined;
  let final: PublicPricePoint | undefined;
  for (const point of history.points) {
    if (point.date > asOf) break;
    if (point.date <= start) initial = point;
    final = point;
  }
  if (!initial?.comparableCents || !final?.comparableCents || final.date <= start) return null;

  if (initial.date !== (sessions?.initial ?? start) || final.date !== (sessions?.final ?? asOf)) return null;

  return {
    value: final.comparableCents / initial.comparableCents - 1,
    source: history.source,
    referenceDate: final.date,
    startDate: initial.date,
  };
}
