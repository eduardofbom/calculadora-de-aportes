import { currentDividendYield, yieldSeries } from "./public-yield.ts";
import type { PublicDividendYield, PublicYieldPoint } from "./public-yield.ts";
import type { Asset, AssetType, Quote } from "./calculator.ts";
import { isQuote, isRecord, SYMBOL_PATTERN } from "./calculator.ts";
import { readPublicCompanyFundamentals } from "./public-company-fundamentals.ts";
import type { PublicCompanyFundamentals } from "./public-company-fundamentals.ts";
import {
  dividendYieldMetric, isPublicReferenceDate, marketCapitalizationMetric, priceAppreciationMetric, rankPublicMarket,
} from "./public-rankings.ts";
import type { PublicRanking, PublicRankingEntry, PublicRankingInput } from "./public-rankings.ts";
import { normalizePublicDistributions } from "./public-distributions.ts";
import type { PublicDistributionHistory } from "./public-distributions.ts";

export type PublicAssetType = AssetType | "unit";

export interface PublicAsset extends Omit<Asset, "type"> {
  type: PublicAssetType;
}

export interface PublicQuote extends Quote {
  source: string;
}

export interface PublicMarketReference {
  source: string;
  referenceDate: string;
}

export interface PublicIndicator extends PublicMarketReference {
  value: number;
}

export interface PublicPriceAppreciation extends PublicIndicator {
  startDate: string;
}

export function isPublicMarketReference(value: unknown): value is PublicMarketReference {
  return isRecord(value) && typeof value.source === "string" && value.source.trim() !== ""
    && isPublicReferenceDate(value.referenceDate);
}

export function isPublicIndicator(value: unknown): value is PublicIndicator {
  return isRecord(value) && typeof value.value === "number" && Number.isFinite(value.value)
    && isPublicMarketReference(value);
}

interface PublicFiiSegment extends PublicMarketReference {
  value: string;
}

type PublicFiiVacancy =
  | { applicability: "applicable"; indicator: PublicIndicator | null }
  | ({ applicability: "not-applicable" } & PublicMarketReference);

export interface PublicFiiFundamentals {
  /** Segmento de atuação informado pela fonte. */
  segment?: PublicFiiSegment | null;
  /** Valores monetários em reais. */
  bookValuePerShare?: PublicIndicator | null;
  netAssets?: PublicIndicator | null;
  averageDailyLiquidity?: PublicIndicator | null;
  /** A vacância aplicável é uma razão de 0 a 1. */
  physicalVacancy?: PublicFiiVacancy | null;
}

function isPublicFiiSegment(value: unknown): value is PublicFiiSegment {
  return isRecord(value) && typeof value.value === "string" && value.value.trim() !== ""
    && isPublicMarketReference(value);
}

function readPublicFiiVacancy(value: unknown): PublicFiiVacancy | null {
  if (!isRecord(value)) return null;
  if (value.applicability === "applicable") {
    const { indicator } = value;
    return {
      applicability: "applicable",
      indicator: isPublicIndicator(indicator) && indicator.value >= 0 && indicator.value <= 1 ? indicator : null,
    };
  }
  if (value.applicability === "not-applicable" && isPublicMarketReference(value)) {
    return { applicability: "not-applicable", source: value.source, referenceDate: value.referenceDate };
  }
  return null;
}

export function readPublicFiiFundamentals(value: unknown): PublicFiiFundamentals | null {
  if (!isRecord(value)) return null;
  const { segment, bookValuePerShare, netAssets, averageDailyLiquidity, physicalVacancy } = value;
  return {
    segment: isPublicFiiSegment(segment) ? segment : null,
    bookValuePerShare: isPublicIndicator(bookValuePerShare) ? bookValuePerShare : null,
    netAssets: isPublicIndicator(netAssets) ? netAssets : null,
    averageDailyLiquidity: isPublicIndicator(averageDailyLiquidity) && averageDailyLiquidity.value >= 0
      ? averageDailyLiquidity : null,
    physicalVacancy: readPublicFiiVacancy(physicalVacancy),
  };
}

export interface PublicPricePoint {
  date: string;
  closeCents: number | null;
  comparableCents: number | null;
}

export interface PublicPriceHistory {
  source: string;
  referenceDate: string;
  period: { start: string; end: string };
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

  let previousDate = "";
  for (const point of value.points) {
    if (!isRecord(point) || !isPublicReferenceDate(point.date)
      || point.date < start || point.date > end || point.date <= previousDate
      || !isCloseCents(point.closeCents) || !isCloseCents(point.comparableCents)) return false;
    previousDate = point.date;
  }
  return true;
}

function calculatePriceAppreciation(history: PublicPriceHistory, asOf: string): PublicPriceAppreciation | null {
  const anniversary = new Date(asOf);
  const month = anniversary.getUTCMonth();
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() - 1);
  if (anniversary.getUTCMonth() !== month) anniversary.setUTCDate(0);
  const start = anniversary.toISOString().slice(0, 10);
  if (history.period.start > start || history.period.end < asOf) return null;

  let initial: PublicPricePoint | undefined;
  let final: PublicPricePoint | undefined;
  for (const point of history.points) {
    if (point.date > asOf) break;
    if (point.date <= start) initial = point;
    final = point;
  }
  if (!initial?.comparableCents || !final?.comparableCents || final.date <= start) return null;

  return {
    value: final.comparableCents / initial.comparableCents - 1,
    source: history.source,
    referenceDate: final.date,
    startDate: initial.date,
  };
}

export interface PublicAssetDetail {
  asset: PublicAsset;
  dividendYield?: PublicDividendYield | null;
  monthEndSessions?: readonly string[];
  monthlyYield?: PublicYieldPoint[];
  yearEndSessions?: readonly string[];
  annualYield?: PublicYieldPoint[];
  quote: PublicQuote | null;
  priceToBook?: PublicIndicator | null;
  marketCapitalization?: PublicIndicator | null;
  priceHistory?: PublicPriceHistory | null;
  priceAppreciation?: PublicPriceAppreciation | null;
  companyFundamentals?: PublicCompanyFundamentals | null;
  distributions?: PublicDistributionHistory | null;
  fiiFundamentals?: PublicFiiFundamentals | null;
}

interface PublicMarketTransport {
  search(term: string): Promise<PublicAsset[]>;
  asset(ticker: string): Promise<PublicAssetDetail | null>;
  rankings?(): Promise<PublicRankingInput[]>;
}

export const publicAssetLabels: Record<PublicAssetType, string> = {
  stock: "Ação",
  unit: "Unit",
  fii: "FII",
};

export function publicAssetPath(symbol: string) {
  return `/pesquisa/${symbol}`;
}

export function isPublicAsset(value: unknown): value is PublicAsset {
  return isRecord(value) && typeof value.symbol === "string" && SYMBOL_PATTERN.test(value.symbol)
    && typeof value.name === "string"
    && (value.type === "stock" || value.type === "unit" || value.type === "fii");
}

function isPublicQuote(value: unknown): value is PublicQuote {
  return isRecord(value) && typeof value.source === "string" && value.source.trim() !== "" && isQuote(value);
}

export function isPublicAssetDetail(value: unknown): value is PublicAssetDetail {
  return isRecord(value) && isPublicAsset(value.asset) && (value.quote === null || isPublicQuote(value.quote));
}

function readMarketCapitalization(value: unknown): PublicIndicator | null {
  return isPublicIndicator(value) && value.value >= 0 ? value : null;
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
    const reading = readMarketCapitalization(marketCapitalization);
    return reading && reading.source === input.source && reading.referenceDate === input.referenceDate
      && reading.value > 0 ? reading.value : undefined;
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
    candidates.push({ asset: selected.asset, value: valueFor(selected) });
  }

  return candidates;
}

export function createPublicMarket(transport: PublicMarketTransport) {
  return {
    async search(term: string): Promise<PublicAsset[]> {
      return (await transport.search(term.trim())).filter(isPublicAsset);
    },

    async rankings(): Promise<PublicRanking[]> {
      const inputs = await transport.rankings?.() ?? [];
      return inputs.flatMap((input) => {
        const entries = input.entries.filter(({ asset }) => isPublicAsset(asset));
        if (input.metric.id === dividendYieldMetric.id) {
          if (!isPublicReferenceDate(input.referenceDate)) return [];
          return rankPublicMarket({
            ...input,
            metric: dividendYieldMetric,
            entries: entries.map(({ asset, distributions, priceHistory }) => ({
              asset,
              value: currentDividendYield(
                normalizePublicDistributions(distributions, asset.type),
                isPublicPriceHistory(priceHistory) ? priceHistory : null,
                input.referenceDate,
              )?.value,
            })),
          });
        }
        if (input.metric.id === marketCapitalizationMetric.id) {
          return rankPublicMarket({
            ...input,
            metric: marketCapitalizationMetric,
            entries: marketCapitalizationEntries(input, entries),
          });
        }
        if (input.metric.id !== priceAppreciationMetric.id) return rankPublicMarket({ ...input, entries });
        if (!isPublicReferenceDate(input.referenceDate)) return [];
        return rankPublicMarket({
          ...input,
          metric: priceAppreciationMetric,
          entries: entries.map(({ asset, priceHistory }) => ({
            asset,
            value: isPublicPriceHistory(priceHistory)
              ? calculatePriceAppreciation(priceHistory, input.referenceDate)?.value
              : undefined,
          })),
        });
      });
    },

    async asset(ticker: string): Promise<PublicAssetDetail | null> {
      const symbol = ticker.trim().toUpperCase();
      if (!SYMBOL_PATTERN.test(symbol)) return null;
      const detail = await transport.asset(symbol);
      if (!detail || !isPublicAsset(detail.asset) || detail.asset.symbol !== symbol) return null;
      const distributions = normalizePublicDistributions(detail.distributions, detail.asset.type);
      const prices = isPublicPriceHistory(detail.priceHistory) ? detail.priceHistory : null;
      const yieldReference = prices?.period.end ?? distributions?.referenceDate;
      return {
        ...detail,
        ...((detail.distributions !== undefined || detail.priceHistory !== undefined || detail.dividendYield !== undefined) && {
          dividendYield: yieldReference ? currentDividendYield(distributions, prices, yieldReference) : null,
        }),
        ...((detail.monthEndSessions !== undefined || detail.monthlyYield !== undefined) && {
          monthlyYield: yieldSeries("monthly", detail.monthEndSessions ?? [], distributions, prices),
        }),
        ...((detail.yearEndSessions !== undefined || detail.annualYield !== undefined) && {
          annualYield: yieldSeries("annual", detail.yearEndSessions ?? [], distributions, prices),
        }),
        quote: isPublicQuote(detail.quote) ? detail.quote : null,
        ...(detail.priceHistory !== undefined && {
          priceHistory: prices,
          priceAppreciation: prices ? calculatePriceAppreciation(prices, prices.period.end) : null,
        }),
        ...(detail.companyFundamentals !== undefined && {
          companyFundamentals: detail.asset.type === "fii"
            ? null
            : readPublicCompanyFundamentals(detail.companyFundamentals),
        }),
        ...(detail.distributions !== undefined && {
          distributions,
        }),
        ...(detail.fiiFundamentals !== undefined && {
          fiiFundamentals: detail.asset.type === "fii" ? readPublicFiiFundamentals(detail.fiiFundamentals) : null,
        }),
        ...(detail.marketCapitalization !== undefined && {
          marketCapitalization: readMarketCapitalization(detail.marketCapitalization),
        }),
        ...(detail.priceToBook !== undefined && {
          priceToBook: isPublicIndicator(detail.priceToBook) ? detail.priceToBook : null,
        }),
      };
    },
  };
}
