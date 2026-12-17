import { isRecord } from "./calculator.ts";
import type { PublicAssetType } from "./public-market.ts";
import { isPublicReferenceDate } from "./public-rankings.ts";

export type PublicDistributionType = "dividend" | "jcp" | "income" | "amortization";

export interface PublicDistribution {
  id: string;
  type: PublicDistributionType;
  grossAmountBrlPerUnit: number;
  /** Data-com. */
  recordDate: string;
  /** Actual payment date for a confirmed payment. */
  paymentDate: string;
  source: string;
  referenceDate: string;
}

export interface PublicDistributionHistory {
  source: string;
  referenceDate: string;
  /** Inclusive payment-date bounds. Only complete coverage can confirm an empty window. */
  coverage: { status: "complete" | "partial"; from: string; through: string };
  events: readonly PublicDistribution[];
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isDistribution(event: unknown, assetType: PublicAssetType): event is PublicDistribution {
  if (!isRecord(event)) return false;
  const { id, type, grossAmountBrlPerUnit, recordDate, paymentDate, referenceDate, source } = event;
  const applicableType = type === "amortization" || (assetType === "fii"
    ? type === "income"
    : type === "dividend" || type === "jcp");

  return isText(id) && applicableType && isText(source)
    && typeof grossAmountBrlPerUnit === "number"
    && Number.isFinite(grossAmountBrlPerUnit) && grossAmountBrlPerUnit >= 0
    && isPublicReferenceDate(referenceDate) && isPublicReferenceDate(recordDate)
    && isPublicReferenceDate(paymentDate) && recordDate <= paymentDate;
}

export function normalizePublicDistributions(
  history: unknown,
  assetType: PublicAssetType,
): PublicDistributionHistory | null {
  if (!isRecord(history)) return null;
  const { source, referenceDate, coverage, events } = history;
  if (!isText(source) || !isPublicReferenceDate(referenceDate) || !isRecord(coverage) || !Array.isArray(events)) {
    return null;
  }
  const { status, from, through } = coverage;
  if ((status !== "complete" && status !== "partial")
    || !isPublicReferenceDate(from) || !isPublicReferenceDate(through) || from > through || through > referenceDate) {
    return null;
  }

  const byId = new Map<string, PublicDistribution | null>();
  for (const event of events) {
    if (!isDistribution(event, assetType) || event.referenceDate > referenceDate
      || event.paymentDate < from || event.paymentDate > through) continue;
    byId.set(event.id, byId.has(event.id) ? null : event);
  }
  const payments = [...byId.values()].filter((event) => event !== null)
    .sort((first, second) => second.paymentDate.localeCompare(first.paymentDate)
      || first.id.localeCompare(second.id));

  return {
    source,
    referenceDate,
    coverage: { status: payments.length === events.length ? status : "partial", from, through },
    events: payments,
  };
}
