import { isRecord } from "./calculator.ts";
import { isPublicReferenceDate } from "./public-rankings.ts";

export interface PublicCompanyFundamentals {
  source: string;
  referenceDate: string;
  sector: string | null;
  priceToEarnings: number | null;
  // Percentage indicators are ratios: 0.15 represents 15%.
  returnOnEquity: number | null;
  netMargin: number | null;
  netDebtToEbitda: number | null;
}

function finiteValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function readPublicCompanyFundamentals(input: unknown): PublicCompanyFundamentals | null {
  if (!isRecord(input) || typeof input.source !== "string" || !input.source.trim()
    || !isPublicReferenceDate(input.referenceDate)) return null;
  return {
    source: input.source,
    referenceDate: input.referenceDate,
    sector: typeof input.sector === "string" ? input.sector.trim() || null : null,
    priceToEarnings: finiteValue(input.priceToEarnings),
    returnOnEquity: finiteValue(input.returnOnEquity),
    netMargin: finiteValue(input.netMargin),
    netDebtToEbitda: finiteValue(input.netDebtToEbitda),
  };
}
