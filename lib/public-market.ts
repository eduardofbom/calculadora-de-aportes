import type { Asset, AssetType, Quote } from "./calculator.ts";
import { isQuote, isRecord, SYMBOL_PATTERN } from "./calculator.ts";

export type PublicAssetType = AssetType | "unit";

export interface PublicAsset extends Omit<Asset, "type"> {
  type: PublicAssetType;
}

export interface PublicQuote extends Quote {
  source: string;
}

export interface PublicAssetDetail {
  asset: PublicAsset;
  quote: PublicQuote | null;
}

interface PublicMarketTransport {
  search(term: string): Promise<PublicAsset[]>;
  asset(ticker: string): Promise<PublicAssetDetail | null>;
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

    async asset(ticker: string): Promise<PublicAssetDetail | null> {
      const symbol = ticker.trim().toUpperCase();
      if (!SYMBOL_PATTERN.test(symbol)) return null;
      const detail = await transport.asset(symbol);
      if (!detail || !isPublicAsset(detail.asset) || detail.asset.symbol !== symbol) return null;
      return { ...detail, quote: isPublicQuote(detail.quote) ? detail.quote : null };
    },
  };
}
