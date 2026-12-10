import assert from "node:assert/strict";
import { test } from "node:test";
import { createMarket, MarketError } from "../lib/market.ts";

test("busca FII usa subtipo, ignora preços e reutiliza o catálogo em cache", async () => {
  let requests = 0;
  const market = createMarket(async (input) => {
    requests += 1;
    const url = new URL(String(input));
    assert.equal(url.origin, "https://brapi.dev");
    assert.equal(url.searchParams.get("type"), "fund");
    assert.equal(url.searchParams.get("subType"), "fii");
    return Response.json({ results: [
      { symbol: "MXRF11", name: "Maxi Renda", assetType: "fund", subType: "fii", quote: { lastPrice: 10.52 } },
      { symbol: "BOVA11", assetType: "fund", subType: "etf" },
    ] });
  });
  const assets = [{ symbol: "MXRF11", name: "Maxi Renda", type: "fii" }];
  assert.deepEqual(await market.search("MX", "fii"), assets);
  assert.deepEqual(await market.search("mx", "fii"), assets);
  assert.equal(requests, 1);
});

test("cotação serializa consultas, protege a credencial e normaliza a resposta", async () => {
  let active = 0;
  const market = createMarket(async (input, options) => {
    const symbol = new URL(String(input)).searchParams.get("symbols");
    assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer test-token");
    assert.equal(++active, 1);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    if (symbol === "MXRF11") return new Response(null, { status: 429 });
    return Response.json({ results: [{ requestedSymbol: symbol, data: { currency: "BRL", regularMarketPrice: 10.075, regularMarketTime: "2026-12-10T15:00:00Z" } }] });
  }, "test-token");

  const [first, second] = await Promise.allSettled([market.quote("PETR4"), market.quote("MXRF11")]);
  assert.deepEqual(first, { status: "fulfilled", value: { cents: 1008, time: "2026-12-10T15:00:00.000Z" } });
  assert.equal(second.status, "rejected");
  if (second.status === "rejected") {
    assert.ok(second.reason instanceof MarketError);
    assert.equal(second.reason.status, 429);
    assert.doesNotMatch(second.reason.message, /test-token/);
  }
});
