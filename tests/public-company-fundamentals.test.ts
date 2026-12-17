import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";

test("consulta fundamentos de ação e unit com origem e preserva zero explícito e dados ausentes", async () => {
  const stockFundamentals = {
    sector: "Bens industriais",
    source: "Amostra de fundamentos",
    referenceDate: "2026-09-30",
    priceToEarnings: 12.5,
    returnOnEquity: 0.15,
    netMargin: 0,
    netDebtToEbitda: 1.75,
  };
  const unitFundamentals = {
    ...stockFundamentals,
    sector: "Energia elétrica",
    priceToEarnings: -5.25,
    returnOnEquity: null,
    netMargin: 0.073,
    netDebtToEbitda: Number.NaN,
  };
  const details = [
    { asset: { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" as const },
      quote: null, companyFundamentals: stockFundamentals },
    { asset: { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" as const },
      quote: null, companyFundamentals: unitFundamentals },
    { asset: { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" as const },
      quote: null, companyFundamentals: stockFundamentals },
    { asset: { symbol: "AUSN3", name: "Dados Ausentes", type: "stock" as const },
      quote: null, companyFundamentals: { ...stockFundamentals, referenceDate: "2026-02-31" } },
  ];

  const market = createPublicMarket({
    async search() { return []; },
    async asset(ticker) { return details.find(({ asset }) => asset.symbol === ticker) ?? null; },
  });

  assert.deepEqual((await market.asset("ACAO3"))?.companyFundamentals, stockFundamentals);
  assert.deepEqual((await market.asset("UNIT11"))?.companyFundamentals, {
    ...unitFundamentals,
    netDebtToEbitda: null,
  });
  assert.equal((await market.asset("FUNX11"))?.companyFundamentals, null);
  assert.equal((await market.asset("AUSN3"))?.companyFundamentals, null);
});
