import type { PublicRankingMetric } from "../../lib/public-rankings";

const multiples = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const referenceDates = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });

export function formatMarketValue(value: number, format: PublicRankingMetric["format"]) {
  if (format === "multiple") return `${multiples.format(value)}×`;
}

export function formatMarketReferenceDate(value: string) {
  return referenceDates.format(new Date(value));
}
