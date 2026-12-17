import { createPublicMarket } from "./public-market.ts";
import type { PublicAssetDetail } from "./public-market.ts";
import { priceToBookMetric } from "./public-rankings.ts";

const source = "Amostra de desenvolvimento";
const referenceDate = "2026-12-10";
const time = "2026-12-10T20:00:00.000Z";
const details: PublicAssetDetail[] = [
  {
    asset: { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" },
    quote: { cents: 2523, time, source },
    priceToBook: { value: 1.37, referenceDate, source },
  },
  {
    asset: { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" },
    quote: { cents: 0, time, source },
    priceToBook: { value: 0.82, referenceDate, source },
  },
  {
    asset: { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" },
    quote: null,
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
