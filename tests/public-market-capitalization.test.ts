import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";
import type { PublicAsset } from "../lib/public-market.ts";
import { marketCapitalizationMetric } from "../lib/public-rankings.ts";

const source = "Valores de fechamento de teste";
const referenceDate = "2026-12-10";
const primaryShare: PublicAsset = { symbol: "ABCD3", name: "Companhia Alfa", type: "stock" };
const unit: PublicAsset = { symbol: "WXYZ11", name: "Companhia Alfa", type: "unit" };
const otherShare: PublicAsset = { symbol: "ZYXW4", name: "Companhia Alfa", type: "stock" };
const separateCompany: PublicAsset = { symbol: "ABCD4", name: "Companhia Beta", type: "stock" };
const fund: PublicAsset = { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" };
const fundAlias: PublicAsset = { symbol: "YFII11", name: "Fundo Exemplo", type: "fii" };
const anotherFund: PublicAsset = { symbol: "AQFI11", name: "Segundo Fundo", type: "fii" };
const unknownCompany: PublicAsset = { symbol: "MISS3", name: "Identidade ausente", type: "stock" };
const invalidFund: PublicAsset = { symbol: "INVA11", name: "Sem valor válido", type: "fii" };

function reading(value: number) {
  return { value, source, referenceDate };
}

test("consulta o maior valor de mercado uma vez por empresa ou fundo e abre a medida da ficha", async () => {
  const entries = [
    { asset: otherShare, entityId: "company-alpha", averageDailyTradingValueBrl: 500_000, marketCapitalization: reading(8_000_000_000) },
    { asset: primaryShare, entityId: "company-alpha", averageDailyTradingValueBrl: 10_000, marketCapitalization: reading(8_000_000_000) },
    { asset: separateCompany, entityId: "company-beta", marketCapitalization: reading(3_500_000_000) },
    { asset: unit, entityId: "company-alpha", averageDailyTradingValueBrl: 500_000, marketCapitalization: reading(8_000_000_000) },
    { asset: fundAlias, entityId: "company-alpha", marketCapitalization: reading(900_000_000) },
    { asset: fund, entityId: "company-alpha", marketCapitalization: reading(900_000_000) },
    { asset: anotherFund, entityId: "fund-second", marketCapitalization: reading(650_000_000) },
    { asset: unknownCompany, marketCapitalization: reading(80_000_000_000) },
    { asset: invalidFund, entityId: "fund-invalid", marketCapitalization: reading(Infinity) },
  ];
  const market = createPublicMarket({
    async search() { return []; },
    async asset(symbol) {
      const entry = entries.find(({ asset }) => asset.symbol === symbol);
      return entry ? { asset: entry.asset, quote: null, marketCapitalization: entry.marketCapitalization } : null;
    },
    async rankings() {
      return [{
        metric: marketCapitalizationMetric, source, referenceDate,
        coverage: { stocks: "complete", fiis: "complete" }, entries,
      }];
    },
  });

  const [stocks, fiis] = await market.rankings();
  assert.deepEqual(stocks.items, [
    { position: 1, asset: unit, value: 8_000_000_000 },
    { position: 2, asset: separateCompany, value: 3_500_000_000 },
  ]);
  assert.deepEqual(fiis.items, [
    { position: 1, asset: fund, value: 900_000_000 },
    { position: 2, asset: anotherFund, value: 650_000_000 },
  ]);
  for (const list of [stocks, fiis]) {
    assert.equal(list.coverage, "partial");
    assert.equal(list.source, source);
    assert.equal(list.referenceDate, referenceDate);
    for (const { asset, value } of list.items) {
      assert.deepEqual((await market.asset(asset.symbol))?.marketCapitalization, reading(value));
    }
  }
  assert.equal((await market.asset(invalidFund.symbol))?.marketCapitalization, null);
});

test("limita o ranking a cinco empresas sem tratar a consolidação como cobertura parcial", async () => {
  const symbols = ["ALFA3", "BETA3", "COMP3", "DELT3", "ECHO3", "FOXT3"];
  const entries = symbols.map((symbol, index) => ({
    asset: { symbol, name: symbol, type: "stock" as const },
    entityId: symbol,
    averageDailyTradingValueBrl: 50_000,
    marketCapitalization: reading(6_000_000_000 - index * 1_000_000),
  })).reverse();
  entries.push({ ...entries[5], asset: { ...entries[5].asset, symbol: "ALFA4" } });
  const market = createPublicMarket({
    async search() { return []; },
    async asset() { return null; },
    async rankings() {
      return [{
        metric: marketCapitalizationMetric, source, referenceDate,
        coverage: { stocks: "complete", fiis: "complete" }, entries,
      }];
    },
  });

  const [stocks] = await market.rankings();
  assert.equal(stocks.coverage, "complete");
  assert.deepEqual(stocks.items.map(({ asset }) => asset.symbol), ["ALFA3", "BETA3", "COMP3", "DELT3", "ECHO3"]);
});

test("omite valores sem referência comparável ou empresa sem liquidez comparável", async () => {
  const entries = [
    { asset: unit, entityId: "company-alpha", averageDailyTradingValueBrl: 100, marketCapitalization: reading(100) },
    { asset: primaryShare, entityId: "company-alpha", marketCapitalization: reading(100) },
    { asset: separateCompany, entityId: "company-beta", marketCapitalization: { ...reading(100), referenceDate: "2026-12-09" } },
    { asset: fund, entityId: "fund-one", marketCapitalization: reading(0) },
    { asset: anotherFund, entityId: "fund-two", marketCapitalization: reading(-1) },
  ];
  const market = createPublicMarket({
    async search() { return []; },
    async asset(symbol) {
      const entry = entries.find(({ asset }) => asset.symbol === symbol);
      return entry ? { asset: entry.asset, quote: null, marketCapitalization: entry.marketCapitalization } : null;
    },
    async rankings() {
      return [{
        metric: marketCapitalizationMetric, source, referenceDate,
        coverage: { stocks: "complete", fiis: "complete" }, entries,
      }];
    },
  });

  const [stocks, fiis] = await market.rankings();
  assert.deepEqual(stocks.items, []);
  assert.deepEqual(fiis.items, []);
  assert.deepEqual((await market.asset(fund.symbol))?.marketCapitalization, reading(0));
  assert.equal((await market.asset(anotherFund.symbol))?.marketCapitalization, null);
});

test("separa o valor total do ticker mais líquido e omite totais conflitantes", async () => {
  const entries = [
    { asset: primaryShare, entityId: "alpha", averageDailyTradingValueBrl: 10, marketCapitalization: reading(500) },
    { asset: unit, entityId: "alpha", averageDailyTradingValueBrl: 100 },
    { asset: separateCompany, entityId: "beta", averageDailyTradingValueBrl: 50, marketCapitalization: reading(400) },
    { asset: otherShare, entityId: "beta", averageDailyTradingValueBrl: 10, marketCapitalization: reading(300) },
  ];
  const market = createPublicMarket({
    async search() { return []; },
    async asset() { return { asset: unit, quote: null, marketCapitalization: null }; },
    async rankings() {
      return [{ metric: marketCapitalizationMetric, source, referenceDate,
        coverage: { stocks: "complete", fiis: "complete" }, entries }];
    },
  });
  assert.deepEqual((await market.asset(unit.symbol))?.marketCapitalization, reading(500));
  const [stocks] = await market.rankings();
  assert.deepEqual(stocks.items, [{ position: 1, asset: unit, value: 500 }]);
  assert.equal(stocks.coverage, "partial");
});

test("a ficha usa o total consolidado da mesma data ou mais recente e preserva a leitura direta se a fonte falhar", async () => {
  for (const [date, failed, useRanking] of [
    ["2026-12-09", false, true],
    ["2026-12-10", false, true],
    ["2026-12-11", false, false],
    ["2026-12-09", true, false],
  ] as const) {
    const direct = { source: "Ficha direta", referenceDate: date, value: 400 };
    const market = createPublicMarket({
      async search() { return []; },
      async asset() { return { asset: unit, quote: null, marketCapitalization: direct }; },
      async rankings() {
        if (failed) throw new Error("Fonte indisponível");
        return [{
          metric: marketCapitalizationMetric, source, referenceDate,
          coverage: { stocks: "complete", fiis: "complete" },
          entries: [
            { asset: primaryShare, entityId: "alpha", averageDailyTradingValueBrl: 10, marketCapitalization: reading(500) },
            { asset: unit, entityId: "alpha", averageDailyTradingValueBrl: 100 },
          ],
        }];
      },
    });
    assert.deepEqual((await market.asset(unit.symbol))?.marketCapitalization, useRanking ? reading(500) : direct);
  }
});
