import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket, readPublicAssetDetail } from "../lib/public-market.ts";
import type { PublicAsset, PublicAssetDetail } from "../lib/public-market.ts";

const assets: PublicAsset[] = [
  { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" },
  { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" },
  { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" },
];
const date = "2026-12-10T20:00:00.000Z";

test("busca por nome e ticker e preserva a classe de cada ativo", async () => {
  const market = createPublicMarket({
    async search(term) {
      return assets.filter((asset) =>
        asset.symbol === term.toUpperCase() || asset.name.toLowerCase().includes(term.toLowerCase()));
    },
    async asset() { return null; },
  });

  assert.deepEqual(await market.search(" exemplo "), assets);
  assert.deepEqual(await market.search("unit11"), [assets[1]]);
  assert.deepEqual(await market.search("FUNX11"), [assets[2]]);
});

test("consulta a mesma ficha pelo ticker e distingue cotação zero de indisponível", async () => {
  const details: PublicAssetDetail[] = [
    { asset: assets[0], quote: { cents: 2523, time: date, source: "Fonte de teste" } },
    { asset: assets[1], quote: { cents: 0, time: date, source: "Fonte de teste" } },
    { asset: assets[2], quote: null },
  ];
  const market = createPublicMarket({
    async search() { return assets; },
    async asset(ticker) { return details.find(({ asset }) => asset.symbol === ticker) ?? null; },
  });

  for (const [index, result] of (await market.search("exemplo")).entries()) {
    assert.deepEqual(await market.asset(result.symbol.toLowerCase()), details[index]);
  }
  assert.equal(await market.asset("ZZZZ11"), null);
});

test("a ficha entrega o histórico datado com fechamentos e lacunas da fonte", async () => {
  const period = { start: "2025-12-10", end: "2026-12-10" };
  const priceHistory = {
    source: "Fonte de teste",
    referenceDate: "2026-12-11",
    period,
    points: [
      { date: "2025-12-10", closeCents: 4000, comparableCents: 2000 },
      { date: "2026-12-09", closeCents: null, comparableCents: null },
      { date: "2026-12-10", closeCents: 2523, comparableCents: 2523 },
    ],
  };
  const market = createPublicMarket({
    async search() { return assets; },
    async asset(ticker) {
      return ticker === "ACAO3"
        ? { asset: assets[0], quote: null, priceHistory }
        : { asset: assets[1], quote: null, priceHistory: {
          ...priceHistory, period: { ...period, end: "2026-02-30" },
        } };
    },
  });

  assert.deepEqual((await market.asset("ACAO3"))?.priceHistory, priceHistory);
  assert.equal((await market.asset("UNIT11"))?.priceHistory, null);
});

test("a cotação pública rejeita datas civis impossíveis e preserva datas e instantes válidos", async () => {
  for (const time of ["2026-02-30", "2026-02-30T15:00:00Z", "2026-02-28", date]) {
    const quote = { cents: 1234, time, source: "Fonte de teste" };
    const market = createPublicMarket({
      async search() { return []; },
      async asset() { return { asset: assets[0], quote }; },
    });
    assert.deepEqual((await market.asset("ACAO3"))?.quote, time.startsWith("2026-02-30") ? null : quote);
  }
});

test("a leitura HTTP preserva indicadores e séries publicados sem preencher lacunas", () => {
  const referenceDate = "2026-12-10";
  const source = "Publicação de teste";
  const detail: PublicAssetDetail = {
    asset: assets[0], quote: null,
    priceAppreciation: { source, referenceDate, startDate: "2025-12-10", value: 0.25 },
    dividendYield: { source, referenceDate, closeDate: referenceDate, coverage: "complete", value: 0.05 },
    monthlyYield: [{ date: "2026-11-30", amount: 1.25, ratio: null }],
    annualYield: [{ date: "2025-12-30", amount: null, ratio: null }],
  };
  assert.deepEqual(readPublicAssetDetail(detail, "ACAO3"), detail);
});
