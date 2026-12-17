import type { Asset, AssetType, Quote } from "./calculator.ts";
import { isQuote, isRecord, SYMBOL_PATTERN } from "./calculator.ts";
import { readPublicCompanyFundamentals } from "./public-company-fundamentals.ts";
import type { PublicCompanyFundamentals } from "./public-company-fundamentals.ts";
import { isPublicReferenceDate, rankPublicMarket } from "./public-rankings.ts";
import type { PublicRanking, PublicRankingInput } from "./public-rankings.ts";
import { normalizePublicDistributions } from "./public-distributions.ts";
import type { PublicDistributionHistory } from "./public-distributions.ts";

export type PublicAssetType = AssetType | "unit";

export interface PublicAsset extends Omit<Asset, "type"> {
  type: PublicAssetType;
}

export interface PublicQuote extends Quote {
  source: string;
}

export interface PublicIndicator {
  value: number;
  source: string;
  referenceDate: string;
}

export function isPublicIndicator(value: unknown): value is PublicIndicator {
  return isRecord(value) && typeof value.value === "number" && Number.isFinite(value.value)
    && typeof value.source === "string" && value.source.trim() !== ""
    && isPublicReferenceDate(value.referenceDate);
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

export interface PublicAssetDetail {
  asset: PublicAsset;
  quote: PublicQuote | null;
  priceToBook?: PublicIndicator | null;
  priceHistory?: PublicPriceHistory | null;
  companyFundamentals?: PublicCompanyFundamentals | null;
  distributions?: PublicDistributionHistory | null;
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

export function createPublicMarket(transport: PublicMarketTransport) {
  return {
    async search(term: string): Promise<PublicAsset[]> {
      return (await transport.search(term.trim())).filter(isPublicAsset);
    },

    async rankings(): Promise<PublicRanking[]> {
      const inputs = await transport.rankings?.() ?? [];
      return inputs.flatMap((input) => rankPublicMarket({
        ...input,
        entries: input.entries.filter(({ asset }) => isPublicAsset(asset)),
      }));
    },

    async asset(ticker: string): Promise<PublicAssetDetail | null> {
      const symbol = ticker.trim().toUpperCase();
      if (!SYMBOL_PATTERN.test(symbol)) return null;
      const detail = await transport.asset(symbol);
      if (!detail || !isPublicAsset(detail.asset) || detail.asset.symbol !== symbol) return null;
      return {
        ...detail,
        quote: isPublicQuote(detail.quote) ? detail.quote : null,
        ...(detail.priceHistory !== undefined && {
          priceHistory: isPublicPriceHistory(detail.priceHistory) ? detail.priceHistory : null,
        }),
        ...(detail.companyFundamentals !== undefined && {
          companyFundamentals: detail.asset.type === "fii"
            ? null
            : readPublicCompanyFundamentals(detail.companyFundamentals),
        }),
        ...(detail.distributions !== undefined && {
          distributions: normalizePublicDistributions(detail.distributions, detail.asset.type),
        }),
        ...(detail.priceToBook !== undefined && {
          priceToBook: isPublicIndicator(detail.priceToBook) ? detail.priceToBook : null,
        }),
      };
    },
  };
}
