import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";
import type { PublicAsset, PublicPriceHistory } from "../lib/public-market.ts";
import type { PublicRankingMetric } from "../lib/public-rankings.ts";

const source = "Fechamentos de teste";
const referenceDate = "2026-12-06";
const initialSession = "2025-12-05";
const finalSession = "2026-12-04";
const metric = {
  id: "price-appreciation",
  title: "Maiores valorizações em 12 meses",
  order: "desc",
  format: "percent",
} satisfies PublicRankingMetric;

function history(initialRaw: number, initialComparable: number | null, final: number | null): PublicPriceHistory {
  return {
    source,
    referenceDate,
    period: { start: initialSession, end: referenceDate },
    comparisonSessions: { asOf: referenceDate, initial: initialSession, final: finalSession },
    points: [
      { date: initialSession, closeCents: initialRaw, comparableCents: initialComparable },
      { date: "2025-12-08", closeCents: 1100, comparableCents: 1100 },
      { date: finalSession, closeCents: final, comparableCents: final },
    ],
  };
}

test("ordena a valorização de preço por fechamentos comparáveis e limita cada categoria ao Top 5", async () => {
  const candidates = [
    { asset: { symbol: "BAIX3", name: "Queda", type: "stock" }, priceHistory: history(1000, 1000, 750) },
    { asset: { symbol: "GRUP11", name: "Grupamento", type: "unit" }, priceHistory: history(200, 2000, 3000) },
    { asset: { symbol: "DESD3", name: "Desdobramento", type: "stock" }, priceHistory: history(10000, 1000, 1750) },
    { asset: { symbol: "ALTA3", name: "Alta", type: "stock" }, priceHistory: history(1000, 1000, 1250) },
    { asset: { symbol: "ZERO3", name: "Estável", type: "stock" }, priceHistory: history(1000, 1000, 1000) },
    { asset: { symbol: "DECL3", name: "Declínio", type: "stock" }, priceHistory: history(1000, 1000, 500) },
    { asset: { symbol: "FUNX11", name: "Fundo", type: "fii" }, priceHistory: history(2000, 1000, 1500) },
    { asset: { symbol: "FUND11", name: "Fundo em queda", type: "fii" }, priceHistory: history(1000, 1000, 875) },
    { asset: { symbol: "LACU11", name: "Lacuna", type: "fii" }, priceHistory: history(1000, null, 2000) },
  ] satisfies { asset: PublicAsset; priceHistory: PublicPriceHistory }[];
  const market = createPublicMarket({
    async search() { return []; },
    async asset() { return null; },
    async rankings() {
      return [{
        metric, source, referenceDate, coverage: { stocks: "complete", fiis: "complete" },
        entries: candidates,
      }];
    },
  });

  const [stocks, funds] = await market.rankings();
  assert.equal(stocks.referenceDate, referenceDate);
  assert.equal(stocks.source, source);
  assert.equal(stocks.coverage, "complete");
  assert.deepEqual(stocks.items.map(({ asset, position, value }) => [position, asset.symbol, value]), [
    [1, "DESD3", 0.75], [2, "GRUP11", 0.5], [3, "ALTA3", 0.25], [4, "ZERO3", 0], [5, "BAIX3", -0.25],
  ]);
  assert.equal(funds.coverage, "partial");
  assert.deepEqual(funds.items.map(({ asset, value }) => [asset.symbol, value]), [
    ["FUNX11", 0.5], ["FUND11", -0.125],
  ]);
});

test("a ficha informa os pregões usados e trata fechamentos ausentes ou sem base de comparação", async () => {
  const asset: PublicAsset = { symbol: "GRUP11", name: "Grupamento", type: "fii" };
  const valid = history(200, 2000, 3000);
  const market = (priceHistory: PublicPriceHistory | null) => createPublicMarket({
    async search() { return []; },
    async asset() { return { asset, quote: null, priceHistory }; },
  });

  assert.deepEqual((await market(valid).asset(asset.symbol))?.priceAppreciation, {
    value: 0.5,
    source,
    startDate: initialSession,
    referenceDate: finalSession,
  });
  assert.equal((await market(history(1000, 0, 1000)).asset(asset.symbol))?.priceAppreciation, null);
  assert.equal((await market(history(1000, 1000, null)).asset(asset.symbol))?.priceAppreciation, null);
  assert.equal((await market(null).asset(asset.symbol))?.priceAppreciation, null);

  const shortHistory = { ...valid, period: { start: "2026-01-01", end: referenceDate }, points: valid.points.slice(-1) };
  assert.equal((await market(shortHistory).asset(asset.symbol))?.priceAppreciation, null);
});

test("em 29 de fevereiro, seleciona o fechamento de 28 de fevereiro do ano anterior", async () => {
  const asset: PublicAsset = { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" };
  const priceHistory = {
    source,
    referenceDate: "2024-02-29",
    period: { start: "2023-02-28", end: "2024-02-29" },
    points: [
      { date: "2023-02-28", closeCents: 1000, comparableCents: 1000 },
      { date: "2023-03-01", closeCents: 1250, comparableCents: 1250 },
      { date: "2024-02-29", closeCents: 1250, comparableCents: 1250 },
    ],
  };
  const market = createPublicMarket({
    async search() { return []; },
    async asset() { return { asset, quote: null, priceHistory }; },
  });

  assert.equal((await market.asset(asset.symbol))?.priceAppreciation?.value, 0.25);
});

test("não substitui pregões ausentes por cotações antigas na ficha ou no ranking", async () => {
  const asset: PublicAsset = { symbol: "ACAO3", name: "Exemplo", type: "stock" };
  const valid = history(1000, 1000, 1500);
  for (const priceHistory of [
    { ...valid, comparisonSessions: undefined },
    { ...valid, comparisonSessions: { asOf: referenceDate, initial: initialSession, final: "2026-01-12" },
      points: [valid.points[0], { ...valid.points[2], date: "2026-01-12" }] },
    { ...valid, period: { start: "2025-10-10", end: referenceDate },
      comparisonSessions: { asOf: referenceDate, initial: "2025-10-10", final: finalSession },
      points: [{ ...valid.points[0], date: "2025-10-10" }, valid.points[2]] },
    { ...valid, points: [valid.points[0], { ...valid.points[2], date: "2026-01-02" }] },
    { ...valid, period: { start: "2025-01-02", end: referenceDate },
      points: [{ ...valid.points[0], date: "2025-01-02" }, valid.points[2]] },
  ]) {
    const market = createPublicMarket({
      async search() { return []; },
      async asset() { return { asset, quote: null, priceHistory }; },
      async rankings() {
        return [{ metric, source, referenceDate, coverage: { stocks: "complete", fiis: "complete" },
          entries: [{ asset, priceHistory }] }];
      },
    });
    assert.equal((await market.asset(asset.symbol))?.priceAppreciation, null);
    assert.deepEqual((await market.rankings())[0].items, []);
  }
});
