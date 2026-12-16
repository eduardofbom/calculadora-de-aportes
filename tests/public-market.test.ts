import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";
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
