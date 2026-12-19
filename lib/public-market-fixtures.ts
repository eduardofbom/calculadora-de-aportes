import { createPublicMarket } from "./public-market.ts";
import type { PublicAssetDetail } from "./public-market.ts";
import { dividendYieldMetric, marketCapitalizationMetric, priceAppreciationMetric, priceToBookMetric } from "./public-rankings.ts";

const source = "Amostra de desenvolvimento";
const referenceDate = "2026-12-10";
const time = "2026-12-10T20:00:00.000Z";
const distributionCoverage = { from: "2025-12-11", through: referenceDate };
const companyCapitalization = { value: 8_540_000_000, referenceDate, source };

const rankingIdentities: Record<string, { entityId: string; averageDailyTradingValueBrl?: number }> = {
  ACAO3: { entityId: "sample-industrial-company", averageDailyTradingValueBrl: 412_000 },
  ACAO4: { entityId: "sample-industrial-company", averageDailyTradingValueBrl: 30_000 },
  UNIT11: { entityId: "sample-energy-company" },
  FUNX11: { entityId: "sample-logistics-fund" },
  FUNR11: { entityId: "sample-receivables-fund" },
};

const details: PublicAssetDetail[] = [
  {
    asset: { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" },
    marketCapitalization: companyCapitalization,
    quote: { cents: 2523, time, source },
    yearEndSessions: ["2023-12-28", "2024-12-30", "2025-12-30"],
    monthEndSessions: ["2026-07-31", "2026-08-31", "2026-09-30", "2026-10-30", "2026-11-30"],
    distributions: {
      source,
      referenceDate,
      coverage: { ...distributionCoverage, from: "2019-12-31", status: "complete" },
      events: [
        {
          id: "acao3-2023-dividendo",
          type: "dividend",
          grossAmountBrlPerUnit: 1.25,
          recordDate: "2023-07-10",
          paymentDate: "2023-08-01",
          source,
          referenceDate,
        },
        {
          id: "acao3-2026-dividendo",
          type: "dividend",
          grossAmountBrlPerUnit: 0.48426133,
          recordDate: "2026-07-30",
          paymentDate: "2026-09-10",
          source,
          referenceDate: "2026-08-04",
        },
        {
          id: "acao3-2026-jcp",
          type: "jcp",
          grossAmountBrlPerUnit: 0.62594389,
          recordDate: "2026-07-30",
          paymentDate: "2026-11-23",
          source,
          referenceDate: "2026-08-05",
        },
      ],
    },
    priceToBook: { value: 1.37, referenceDate, source },
    companyFundamentals: {
      source,
      referenceDate: "2026-09-30",
      sector: "Bens industriais",
      priceToEarnings: 12.5,
      returnOnEquity: 0.15,
      netMargin: 0,
      netDebtToEbitda: 1.75,
    },
    priceHistory: {
      source,
      referenceDate,
      period: { start: "2024-12-30", end: referenceDate },
      points: [
        { date: "2024-12-30", closeCents: 4200, comparableCents: 2100 },
        { date: "2025-12-10", closeCents: 4000, comparableCents: 2000 },
        { date: "2025-12-30", closeCents: 4100, comparableCents: 2050 },
        { date: "2026-02-10", closeCents: 4220, comparableCents: 2110 },
        { date: "2026-04-10", closeCents: 4560, comparableCents: 2280 },
        { date: "2026-06-10", closeCents: null, comparableCents: null },
        { date: "2026-08-10", closeCents: 2410, comparableCents: 2410 },
        { date: "2026-08-31", closeCents: null, comparableCents: null },
        { date: "2026-09-30", closeCents: 2415, comparableCents: 2415 },
        { date: "2026-10-13", closeCents: 2310, comparableCents: 2310 },
        { date: "2026-10-30", closeCents: 2395, comparableCents: 2395 },
        { date: "2026-11-30", closeCents: 2480, comparableCents: 2480 },
        { date: referenceDate, closeCents: 2523, comparableCents: 2523 },
      ],
    },
  },
  {
    asset: { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" },
    marketCapitalization: { value: 3_400_000_000, referenceDate, source },
    quote: { cents: 0, time, source },
    distributions: {
      source,
      referenceDate,
      coverage: { ...distributionCoverage, status: "complete" },
      events: [],
    },
    priceToBook: { value: 0.82, referenceDate, source },
    companyFundamentals: {
      source,
      referenceDate: "2026-09-30",
      sector: "Energia elétrica",
      priceToEarnings: -5.25,
      returnOnEquity: null,
      netMargin: 0.073,
      netDebtToEbitda: null,
    },
  },
  {
    asset: { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" },
    marketCapitalization: { value: 725_001_250, referenceDate, source },
    quote: null,
    distributions: {
      source,
      referenceDate,
      coverage: { ...distributionCoverage, status: "partial" },
      events: [
        {
          id: "funx11-2026-rendimento",
          type: "income",
          grossAmountBrlPerUnit: 1.15,
          recordDate: "2026-10-30",
          paymentDate: "2026-11-16",
          source,
          referenceDate: "2026-11-03",
        },
        {
          id: "funx11-2026-amortizacao",
          type: "amortization",
          grossAmountBrlPerUnit: 22.4,
          recordDate: "2026-10-20",
          paymentDate: "2026-11-12",
          source,
          referenceDate: "2026-10-26",
        },
      ],
    },
    priceToBook: { value: 0.91, referenceDate, source },
    priceHistory: {
      source,
      referenceDate,
      period: { start: "2025-12-10", end: referenceDate },
      points: [
        { date: "2025-12-10", closeCents: 1500, comparableCents: 6000 },
        { date: referenceDate, closeCents: 6750, comparableCents: 6750 },
      ],
    },
    fiiFundamentals: {
      segment: { value: "Logística", referenceDate, source },
      bookValuePerShare: { value: 121.34, referenceDate, source },
      netAssets: { value: 987654321.09, referenceDate, source },
      averageDailyLiquidity: { value: 712340.25, referenceDate, source },
      physicalVacancy: { applicability: "applicable", indicator: { value: 0, referenceDate, source } },
    },
  },
  {
    asset: { symbol: "FUNR11", name: "Fundo de Recebíveis Exemplo", type: "fii" },
    marketCapitalization: { value: 176_500_000, referenceDate, source },
    quote: null,
    distributions: {
      source,
      referenceDate,
      coverage: { ...distributionCoverage, status: "complete" },
      events: [{
        id: "funr11-2026-rendimento",
        type: "income",
        grossAmountBrlPerUnit: 9.52,
        recordDate: "2026-10-30",
        paymentDate: "2026-11-16",
        source,
        referenceDate: "2026-11-03",
      }],
    },
    priceHistory: {
      source,
      referenceDate,
      period: { start: referenceDate, end: referenceDate },
      points: [{ date: referenceDate, closeCents: 9854, comparableCents: null }],
    },
    fiiFundamentals: {
      segment: { value: "Títulos e Valores Mobiliários", referenceDate, source },
      bookValuePerShare: { value: 98.54, referenceDate, source },
      netAssets: { value: 168750000, referenceDate, source },
      averageDailyLiquidity: null,
      physicalVacancy: { applicability: "not-applicable", referenceDate, source },
    },
  },
  {
    asset: { symbol: "ACAO4", name: "Companhia Exemplo", type: "stock" },
    marketCapitalization: companyCapitalization,
    quote: null,
  },
];

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
}

export const fixturePublicMarket = createPublicMarket({
  async search(term) {
    const query = normalize(term);
    return details.map(({ asset }) => asset).filter(({ symbol, name }) =>
      normalize(symbol).includes(query) || normalize(name).includes(query));
  },
  async rankings() {
    return [{
      metric: dividendYieldMetric,
      source,
      referenceDate,
      coverage: { stocks: "partial", fiis: "partial" },
      entries: details,
    }, {
      metric: priceToBookMetric,
      source,
      referenceDate,
      coverage: { stocks: "partial", fiis: "partial" },
      entries: details.map(({ asset, priceToBook }) => ({ asset, value: priceToBook?.value })),
    }, {
      metric: priceAppreciationMetric,
      source,
      referenceDate,
      coverage: { stocks: "partial", fiis: "partial" },
      entries: details,
    }, {
      metric: marketCapitalizationMetric,
      source,
      referenceDate,
      coverage: { stocks: "partial", fiis: "partial" },
      entries: details.map(({ asset, marketCapitalization }) => ({
        asset, marketCapitalization, ...rankingIdentities[asset.symbol],
      })),
    }];
  },
  async asset(symbol) {
    return details.find(({ asset }) => asset.symbol === symbol) ?? null;
  },
});
