import { isPublicReferenceDate } from "./public-dates.ts";
import { calculatePriceAppreciation, isPublicPriceHistory } from "./public-prices.ts";
import type { PublicPriceHistory } from "./public-prices.ts";
export { isPublicPriceHistory } from "./public-prices.ts";
export type { PublicPriceHistory, PublicPricePoint } from "./public-prices.ts";
import { currentDividendYield, yieldSeries } from "./public-yield.ts";
import type { PublicDividendYield, PublicYieldPoint } from "./public-yield.ts";
import type { Asset, AssetType, Quote } from "./calculator.ts";
import { isQuote, isRecord, SYMBOL_PATTERN } from "./calculator.ts";
import { readPublicCompanyFundamentals } from "./public-company-fundamentals.ts";
import type { PublicCompanyFundamentals } from "./public-company-fundamentals.ts";
import { marketCapitalizationMetric, rankPublicMarket } from "./public-rankings.ts";
import type { PublicRanking, PublicRankingInput } from "./public-rankings.ts";
import { isPublishedDistributionHistory, normalizePublicDistributions } from "./public-distributions.ts";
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
  return isRecord(value) && typeof value.source === "string" && value.source.trim() !== "" && isQuote(value)
    && (value.time === null || !/^\d{4}-\d{2}-\d{2}/.test(value.time)
      || isPublicReferenceDate(value.time.slice(0, 10)));
}

function readSessions(value: unknown): string[] {
  return Array.isArray(value) && value.every(isPublicReferenceDate) ? value : [];
}

function readBaseDetail(detail: unknown, symbol: string): PublicAssetDetail | null {
  if (!isRecord(detail) || !isPublicAsset(detail.asset) || detail.asset.symbol !== symbol) return null;
  const { asset, quote, marketCapitalization, priceToBook } = detail;
  const result: PublicAssetDetail = { asset, quote: isPublicQuote(quote) ? quote : null };
  if (detail.priceHistory !== undefined) {
    result.priceHistory = isPublicPriceHistory(detail.priceHistory) ? detail.priceHistory : null;
  }
  if (detail.companyFundamentals !== undefined) {
    result.companyFundamentals = asset.type === "fii" ? null : readPublicCompanyFundamentals(detail.companyFundamentals);
  }
  if (detail.fiiFundamentals !== undefined) {
    result.fiiFundamentals = asset.type === "fii" ? readPublicFiiFundamentals(detail.fiiFundamentals) : null;
  }
  if (marketCapitalization !== undefined) {
    result.marketCapitalization = isPublicIndicator(marketCapitalization) && marketCapitalization.value >= 0
      ? marketCapitalization : null;
  }
  if (priceToBook !== undefined) result.priceToBook = isPublicIndicator(priceToBook) ? priceToBook : null;
  return result;
}

function prepareAssetDetail(detail: PublicAssetDetail | null, symbol: string) {
  const result = readBaseDetail(detail, symbol);
  if (!detail || !result) return null;
  const prices = result.priceHistory ?? null;
  const distributions = normalizePublicDistributions(detail.distributions, result.asset.type);
  if (detail.distributions !== undefined) result.distributions = distributions;
  if (detail.priceHistory !== undefined || detail.priceAppreciation !== undefined) {
    result.priceAppreciation = prices ? calculatePriceAppreciation(prices, prices.period.end) : null;
  }
  if (detail.distributions !== undefined || detail.priceHistory !== undefined || detail.dividendYield !== undefined) {
    const end = prices?.period.end ?? distributions?.referenceDate;
    result.dividendYield = end ? currentDividendYield(distributions, prices, end) : null;
  }
  if (detail.monthEndSessions !== undefined || detail.monthlyYield !== undefined) {
    result.monthEndSessions = readSessions(detail.monthEndSessions);
    result.monthlyYield = yieldSeries("monthly", result.monthEndSessions, distributions, prices);
  }
  if (detail.yearEndSessions !== undefined || detail.annualYield !== undefined) {
    result.yearEndSessions = readSessions(detail.yearEndSessions);
    result.annualYield = yieldSeries("annual", result.yearEndSessions, distributions, prices);
  }
  return result;
}

function isYieldValue(value: unknown) {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}

function readYieldSeries(value: unknown): PublicYieldPoint[] {
  return Array.isArray(value) && value.every((point) => isRecord(point)
    && isPublicReferenceDate(point.date) && isYieldValue(point.amount) && isYieldValue(point.ratio)) ? value : [];
}

/** Decode the published HTTP representation. Calculations belong to the producer. */
export function readPublicAssetDetail(detail: unknown, symbol: string): PublicAssetDetail | null {
  const result = readBaseDetail(detail, symbol);
  if (!result || !isRecord(detail)) return null;
  const { distributions, priceAppreciation, dividendYield } = detail;
  if (distributions !== undefined) {
    result.distributions = isPublishedDistributionHistory(distributions, result.asset.type) ? distributions : null;
  }
  if (priceAppreciation !== undefined) {
    result.priceAppreciation = isRecord(priceAppreciation) && isPublicIndicator(priceAppreciation)
      && isPublicReferenceDate(priceAppreciation.startDate) && priceAppreciation.startDate < priceAppreciation.referenceDate
      ? { ...priceAppreciation, startDate: priceAppreciation.startDate } : null;
  }
  if (dividendYield !== undefined) {
    result.dividendYield = null;
    if (isRecord(dividendYield) && isPublicMarketReference(dividendYield)) {
      const { coverage, closeDate, value } = dividendYield;
      if ((coverage === "complete" || coverage === "partial" || coverage === "unavailable")
        && (closeDate === null || isPublicReferenceDate(closeDate))
        && (value === null || (coverage === "complete" && closeDate && typeof value === "number" && isYieldValue(value)))) {
        result.dividendYield = { ...dividendYield, coverage, closeDate, value };
      }
    }
  }
  if (detail.monthEndSessions !== undefined) result.monthEndSessions = readSessions(detail.monthEndSessions);
  if (detail.yearEndSessions !== undefined) result.yearEndSessions = readSessions(detail.yearEndSessions);
  if (detail.monthlyYield !== undefined) result.monthlyYield = readYieldSeries(detail.monthlyYield);
  if (detail.annualYield !== undefined) result.annualYield = readYieldSeries(detail.annualYield);
  return result;
}

export function createPublicMarket(transport: PublicMarketTransport) {
  async function rankings(metricId?: string) {
    const inputs = await transport.rankings?.() ?? [];
    return inputs.filter(({ metric }) => !metricId || metric.id === metricId)
      .flatMap((input) => rankPublicMarket({
        ...input, entries: input.entries.filter(({ asset }) => isPublicAsset(asset)),
      }));
  }

  return {
    async search(term: string): Promise<PublicAsset[]> {
      return (await transport.search(term.trim())).filter(isPublicAsset);
    },

    async rankings(): Promise<PublicRanking[]> {
      return rankings();
    },

    async asset(ticker: string): Promise<PublicAssetDetail | null> {
      const symbol = ticker.trim().toUpperCase();
      if (!SYMBOL_PATTERN.test(symbol)) return null;
      const detail = prepareAssetDetail(await transport.asset(symbol), symbol);
      if (!detail || !transport.rankings) return detail;

      // A company's total may be reported only under another share class.
      const totals = await rankings(marketCapitalizationMetric.id).catch(() => []);
      for (const { items, referenceDate, source } of totals) {
        if (detail.marketCapitalization && referenceDate < detail.marketCapitalization.referenceDate) continue;
        const item = items.find(({ asset }) => asset.symbol === symbol && asset.type === detail.asset.type);
        if (item) detail.marketCapitalization = { value: item.value, referenceDate, source };
      }
      return detail;
    },
  };
}
