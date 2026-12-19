import type { PublicDistributionHistory } from "./public-distributions.ts";
import type { PublicAsset, PublicIndicator, PublicPriceHistory } from "./public-market.ts";

export const publicRankingCategories = ["stocks", "fiis"] as const;
export type PublicRankingCategory = typeof publicRankingCategories[number];
export type PublicRankingCoverage = "complete" | "partial";

export interface PublicRankingMetric {
  id: string;
  title: string;
  order: "asc" | "desc";
  format: "multiple" | "percent" | "currency";
  period?: string;
}

export const priceToBookMetric = {
  id: "price-to-book",
  title: "Menores P/VP",
  order: "asc",
  format: "multiple",
} satisfies PublicRankingMetric;

export const priceAppreciationMetric = {
  id: "price-appreciation",
  title: "Maiores valorizações em 12 meses",
  order: "desc",
  format: "percent",
  period: "Variação entre fechamentos comparáveis em 12 meses.",
} satisfies PublicRankingMetric;

export const dividendYieldMetric = {
  id: "dividend-yield",
  title: "Maiores Dividend Yields",
  order: "desc",
  format: "percent",
  period: "Proventos elegíveis brutos pagos nos últimos 12 meses sobre o último fechamento válido.",
} satisfies PublicRankingMetric;

export const marketCapitalizationMetric = {
  id: "market-capitalization",
  title: "Maiores valores de mercado",
  order: "desc",
  format: "currency",
} satisfies PublicRankingMetric;

export interface PublicRankingEntry {
  asset: PublicAsset;
  value?: unknown;
  priceHistory?: PublicPriceHistory | null;
  distributions?: PublicDistributionHistory | null;
  /** Identidade da empresa ou do fundo informada pela fonte. */
  entityId?: string;
  /** Volume financeiro médio diário, em reais, nos últimos 20 pregões. */
  averageDailyTradingValueBrl?: number | null;
  marketCapitalization?: PublicIndicator | null;
}

export interface PublicRankingInput {
  metric: PublicRankingMetric;
  referenceDate: string;
  source: string;
  coverage: Record<PublicRankingCategory, PublicRankingCoverage>;
  entries: readonly PublicRankingEntry[];
}

export interface PublicRanking {
  metric: PublicRankingMetric;
  category: PublicRankingCategory;
  referenceDate: string;
  source: string;
  coverage: PublicRankingCoverage;
  items: { position: number; asset: PublicAsset; value: number }[];
}

export function isPublicReferenceDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

// Compare raw values, then order equal values by the B3 ticker.
export function rankPublicMarket(input: PublicRankingInput): PublicRanking[] {
  const { metric, referenceDate, source, entries, coverage } = input;
  if (!isPublicReferenceDate(referenceDate) || !source.trim()) return [];

  return publicRankingCategories.map((category) => {
    const candidates = entries.filter(({ asset }) => (asset.type === "fii") === (category === "fiis"));
    const valid = candidates.flatMap(({ asset, value }) => {
      if (typeof value !== "number" || !Number.isFinite(value)) return [];
      if (metric.id === priceToBookMetric.id && value <= 0) return [];
      return [{ asset, value }];
    });
    const direction = metric.order === "asc" ? 1 : -1;
    valid.sort((left, right) => direction * (left.value - right.value)
      || left.asset.symbol.localeCompare(right.asset.symbol, "pt-BR"));

    const symbols = new Set<string>();
    const items = [];
    for (const row of valid) {
      if (symbols.has(row.asset.symbol)) continue;
      symbols.add(row.asset.symbol);
      items.push({ ...row, position: items.length + 1 });
      if (items.length === 5) break;
    }

    const partial = coverage[category] === "partial" || items.length < 5 || valid.length < candidates.length;
    return { metric, category, referenceDate, source, coverage: partial ? "partial" : "complete", items };
  });
}
