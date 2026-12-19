import { isRecord } from "./calculator.ts";
import type { PublicAssetType } from "./public-market.ts";
import { isPublicReferenceDate } from "./public-dates.ts";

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

type DistributionEnvelope = Omit<PublicDistributionHistory, "events"> & { events: readonly unknown[] };

function isEnvelope(history: unknown): history is DistributionEnvelope {
  if (!isRecord(history)) return false;
  const { source, referenceDate, coverage, events } = history;
  if (!isText(source) || !isPublicReferenceDate(referenceDate) || !isRecord(coverage) || !Array.isArray(events)) {
    return false;
  }
  const { status, from, through } = coverage;
  if ((status !== "complete" && status !== "partial")
    || !isPublicReferenceDate(from) || !isPublicReferenceDate(through) || from > through || through > referenceDate) {
    return false;
  }

  return true;
}

function isPayment(event: unknown, assetType: PublicAssetType, history: DistributionEnvelope): event is PublicDistribution {
  return isDistribution(event, assetType) && event.referenceDate <= history.referenceDate
    && event.paymentDate >= history.coverage.from && event.paymentDate <= history.coverage.through;
}

export function isPublishedDistributionHistory(
  history: unknown, assetType: PublicAssetType,
): history is PublicDistributionHistory {
  if (!isEnvelope(history)) return false;
  const ids = new Set<string>();
  let previous = history.referenceDate;
  for (const event of history.events) {
    if (!isPayment(event, assetType, history) || ids.has(event.id) || event.paymentDate > previous) return false;
    ids.add(event.id);
    previous = event.paymentDate;
  }
  return true;
}

export function normalizePublicDistributions(
  history: unknown,
  assetType: PublicAssetType,
): PublicDistributionHistory | null {
  if (!isEnvelope(history)) return null;
  const { source, referenceDate, coverage: { from, through, status }, events } = history;
  const byId = new Map<string, PublicDistribution | null>();
  for (const event of events) {
    if (!isPayment(event, assetType, history)) continue;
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
