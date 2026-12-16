import { createPublicMarket } from "./public-market.ts";
import type { PublicAssetDetail } from "./public-market.ts";

const source = "Amostra de desenvolvimento";
const time = "2026-12-10T20:00:00.000Z";
const details: PublicAssetDetail[] = [
  {
    asset: { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" },
    quote: { cents: 2523, time, source },
  },
  {
    asset: { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" },
    quote: { cents: 0, time, source },
  },
  {
    asset: { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" },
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
  async asset(symbol) {
    return details.find(({ asset }) => asset.symbol === symbol) ?? null;
  },
});
