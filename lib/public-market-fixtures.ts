import { createPublicMarket } from "./public-market.ts";
import type { PublicAssetDetail } from "./public-market.ts";
import { priceToBookMetric } from "./public-rankings.ts";

const source = "Amostra de desenvolvimento";
const referenceDate = "2026-12-10";
const time = "2026-12-10T20:00:00.000Z";
const distributionCoverage = { from: "2025-12-11", through: referenceDate };
const details: PublicAssetDetail[] = [
  {
    asset: { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" },
    quote: { cents: 2523, time, source },
    distributions: {
      source,
      referenceDate,
      coverage: { ...distributionCoverage, status: "complete" },
      events: [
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
      period: { start: "2025-12-10", end: referenceDate },
      points: [
        { date: "2025-12-10", closeCents: 4000, comparableCents: 2000 },
        { date: "2026-02-10", closeCents: 4220, comparableCents: 2110 },
        { date: "2026-04-10", closeCents: 4560, comparableCents: 2280 },
        { date: "2026-06-10", closeCents: null, comparableCents: null },
        { date: "2026-08-10", closeCents: 2410, comparableCents: 2410 },
        { date: "2026-10-13", closeCents: 2310, comparableCents: 2310 },
        { date: referenceDate, closeCents: 2523, comparableCents: 2523 },
      ],
    },
  },
  {
    asset: { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" },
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
      metric: priceToBookMetric,
      source,
      referenceDate,
      coverage: { stocks: "partial", fiis: "partial" },
      entries: details.map(({ asset, priceToBook }) => ({ asset, value: priceToBook?.value })),
    }];
  },
  async asset(symbol) {
    return details.find(({ asset }) => asset.symbol === symbol) ?? null;
  },
});
