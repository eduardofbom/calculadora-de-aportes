import type { PublicRankingMetric } from "../../lib/public-rankings";

const multiples = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentages = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const referenceDates = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });

export type MarketValueFormat = PublicRankingMetric["format"] | "percent";

export function formatMarketValue(value: number, format: MarketValueFormat) {
  if (format === "percent") return percentages.format(value);
  return `${multiples.format(value)}×`;
}

export function formatMarketReferenceDate(value: string) {
  return referenceDates.format(new Date(value));
}
