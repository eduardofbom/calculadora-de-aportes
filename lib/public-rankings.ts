import { normalizePublicDistributions } from "./public-distributions.ts";
import { calculatePriceAppreciation, isPublicPriceHistory } from "./public-prices.ts";
import { currentDividendYield } from "./public-yield.ts";
import { isPublicReferenceDate } from "./public-dates.ts";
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

function marketCapitalizationEntries(input: PublicRankingInput, entries: readonly PublicRankingEntry[]) {
  const groups = new Map<string, PublicRankingEntry[]>();
  const candidates: { asset: PublicAsset; value?: number }[] = [];

  for (const entry of entries) {
    const { asset, entityId } = entry;
    if (typeof entityId !== "string" || !entityId.trim()) {
      candidates.push({ asset });
      continue;
    }
    const key = `${asset.type === "fii" ? "fii" : "company"}:${entityId.trim()}`;
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }

  function valueFor({ marketCapitalization }: PublicRankingEntry) {
    const reading = marketCapitalization;
    return reading && reading.source === input.source && reading.referenceDate === input.referenceDate
      && Number.isFinite(reading.value) && reading.value > 0 ? reading.value : undefined;
  }

  for (const group of groups.values()) {
    const isFund = group[0].asset.type === "fii";
    if (!isFund && new Set(group.map(({ asset }) => asset.symbol)).size > 1 && group.some((entry) => {
      const volume = entry.averageDailyTradingValueBrl;
      return typeof volume !== "number" || !Number.isFinite(volume) || volume < 0;
    })) {
      candidates.push({ asset: group[0].asset });
      continue;
    }

    group.sort((left, right) =>
      (isFund ? 0 : (right.averageDailyTradingValueBrl ?? 0) - (left.averageDailyTradingValueBrl ?? 0))
      || left.asset.symbol.localeCompare(right.asset.symbol, "pt-BR"),
    );
    const selected = isFund ? group.find((entry) => valueFor(entry) !== undefined) ?? group[0] : group[0];
    const totals = new Set(group.map(valueFor).filter((value) => value !== undefined));
    candidates.push({ asset: selected.asset, value: totals.size === 1 ? [...totals][0] : undefined });
  }

  return candidates;
}

interface Candidate {
  asset: PublicAsset;
  value?: unknown;
  sources?: string[];
}

function prepareRanking(input: PublicRankingInput): { metric: PublicRankingMetric; entries: readonly Candidate[] } {
  const { entries, referenceDate } = input;
  switch (input.metric.id) {
    case dividendYieldMetric.id:
      return {
        metric: dividendYieldMetric,
        entries: entries.map(({ asset, distributions, priceHistory }) => {
          const payments = normalizePublicDistributions(distributions, asset.type);
          const prices = isPublicPriceHistory(priceHistory) ? priceHistory : null;
          return {
            asset,
            value: currentDividendYield(payments, prices, referenceDate)?.value,
            sources: payments && prices ? [payments.source, prices.source] : [],
          };
        }),
      };
    case marketCapitalizationMetric.id:
      return { metric: marketCapitalizationMetric, entries: marketCapitalizationEntries(input, entries) };
    case priceAppreciationMetric.id:
      return {
        metric: priceAppreciationMetric,
        entries: entries.map(({ asset, priceHistory }) => ({
          asset,
          value: isPublicPriceHistory(priceHistory)
            ? calculatePriceAppreciation(priceHistory, referenceDate)?.value
            : undefined,
        })),
      };
    default:
      return input;
  }
}

// Compare raw values, then order equal values by the B3 ticker.
export function rankPublicMarket(input: PublicRankingInput): PublicRanking[] {
  const { referenceDate, source, coverage } = input;
  if (!isPublicReferenceDate(referenceDate) || !source.trim()) return [];

  const { metric, entries } = prepareRanking(input);
  return publicRankingCategories.map((category) => {
    const candidates = entries.filter(({ asset }) => (asset.type === "fii") === (category === "fiis"));
    const valid = candidates.flatMap(({ asset, value, sources }) => {
      if (typeof value !== "number" || !Number.isFinite(value)) return [];
      if (metric.id === priceToBookMetric.id && value <= 0) return [];
      return [{ asset, value, sources }];
    });
    const direction = metric.order === "asc" ? 1 : -1;
    valid.sort((left, right) => direction * (left.value - right.value)
      || left.asset.symbol.localeCompare(right.asset.symbol, "pt-BR"));

    const symbols = new Set<string>();
    const sources = new Set<string>();
    const items = [];
    for (const row of valid) {
      if (symbols.has(row.asset.symbol)) continue;
      symbols.add(row.asset.symbol);
      for (const source of row.sources ?? []) sources.add(source);
      items.push({ asset: row.asset, value: row.value, position: items.length + 1 });
      if (items.length === 5) break;
    }

    const partial = coverage[category] === "partial" || items.length < 5 || valid.length < candidates.length;
    return {
      metric, category, referenceDate, source: [...sources].join(" · ") || source,
      coverage: partial ? "partial" : "complete", items,
    };
  });
}
