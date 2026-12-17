import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";
import type { PublicAsset } from "../lib/public-market.ts";
import { priceToBookMetric } from "../lib/public-rankings.ts";

const source = "Fonte de teste";
const referenceDate = "2026-12-10";
const stocks: PublicAsset[] = [
  { symbol: "MAIS3", name: "Mais", type: "stock" },
  { symbol: "UNIT11", name: "Unit", type: "unit" },
  { symbol: "ABCD3", name: "Abcd", type: "stock" },
  { symbol: "DELT4", name: "Delta", type: "stock" },
  { symbol: "BETA3", name: "Beta", type: "stock" },
  { symbol: "ECHO3", name: "Echo", type: "stock" },
];
const funds: PublicAsset[] = [
  { symbol: "REAL11", name: "Real", type: "fii" },
  { symbol: "ZERO11", name: "Zero", type: "fii" },
  { symbol: "VAZI11", name: "Vazio", type: "fii" },
  { symbol: "NEGA11", name: "Negativo", type: "fii" },
  { symbol: "INVA11", name: "Inválido", type: "fii" },
  { symbol: "NANX11", name: "Número inválido", type: "fii" },
  { symbol: "INFI11", name: "Infinito", type: "fii" },
];

test("consulta os menores P/VP positivos por categoria, até cinco e com referência", async () => {
  const entries = [
    ...stocks.map((asset, index) => ({ asset, value: [5, 0.45, 0.45, 3.1, 1.1, 3.12][index] })),
    ...funds.map((asset, index) => ({ asset, value: [0.65, 0, null, -1, "0,22", NaN, Infinity][index] })),
  ];
  const market = createPublicMarket({
    async search() { return []; },
    async asset() { return null; },
    async rankings() {
      return [{
        metric: priceToBookMetric,
        source,
        referenceDate,
        coverage: { stocks: "complete", fiis: "complete" },
        entries,
      }];
    },
  });

  const [stockRanking, fundRanking] = await market.rankings();
  assert.equal(stockRanking.category, "stocks");
  assert.equal(stockRanking.coverage, "complete");
  assert.equal(stockRanking.referenceDate, referenceDate);
  assert.equal(stockRanking.source, source);
  assert.deepEqual(stockRanking.items, [
    { position: 1, asset: stocks[2], value: 0.45 },
    { position: 2, asset: stocks[1], value: 0.45 },
    { position: 3, asset: stocks[4], value: 1.1 },
    { position: 4, asset: stocks[3], value: 3.1 },
    { position: 5, asset: stocks[5], value: 3.12 },
  ]);
  assert.equal(fundRanking.category, "fiis");
  assert.equal(fundRanking.coverage, "partial");
  assert.deepEqual(fundRanking.items, [{ position: 1, asset: funds[0], value: 0.65 }]);
});

test("consulta o P/VP da ficha com fonte e referência e preserva zero confirmado", async () => {
  const readings = [0, 0.65, Infinity, null];
  const market = createPublicMarket({
    async search() { return funds.slice(0, readings.length); },
    async asset(symbol) {
      const index = funds.findIndex((asset) => asset.symbol === symbol);
      const value = readings[index];
      return { asset: funds[index], quote: null, priceToBook: value === null ? null : { value, source, referenceDate } };
    },
  });

  for (const [index, { symbol }] of (await market.search("fundo")).entries()) {
    assert.deepEqual(
      (await market.asset(symbol))?.priceToBook,
      index < 2 ? { value: readings[index], source, referenceDate } : null,
    );
  }
});
