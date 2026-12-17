import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";

test("a consulta de FII preserva segmento, valores e a aplicabilidade documentada da vacância", async () => {
  const report = { source: "Informe mensal de teste", referenceDate: "2026-11-30" };
  const vacancyReport = { source: "Relatório da carteira", referenceDate: "2026-11-15" };
  const funds = {
    FUNX11: {
      segment: { ...report, value: "Logística" },
      bookValuePerShare: { ...report, value: 121.34 },
      netAssets: { ...report, value: 987654321.09 },
      averageDailyLiquidity: { ...report, value: 0 },
      physicalVacancy: { applicability: "applicable" as const, indicator: { ...vacancyReport, value: 0 } },
    },
    FUNR11: {
      segment: { ...report, value: "Títulos e Valores Mobiliários" },
      bookValuePerShare: { ...report, value: Number.NaN },
      netAssets: { ...report, value: 80, referenceDate: "2026-11-31" },
      averageDailyLiquidity: null,
      physicalVacancy: { applicability: "not-applicable" as const, ...vacancyReport },
    },
  };
  const market = createPublicMarket({
    async search() { return []; },
    async asset(symbol) {
      const type = symbol === "UNIT11" ? "unit" as const : "fii" as const;
      const fundamentals = symbol === "FUNR11" ? funds.FUNR11 : funds.FUNX11;
      return { asset: { symbol, name: "Exemplo", type }, quote: null, fiiFundamentals: fundamentals };
    },
  });

  assert.deepEqual((await market.asset("FUNX11"))?.fiiFundamentals, funds.FUNX11);
  assert.deepEqual((await market.asset("FUNR11"))?.fiiFundamentals, {
    ...funds.FUNR11, bookValuePerShare: null, netAssets: null,
  });
  assert.equal((await market.asset("UNIT11"))?.fiiFundamentals, null);
});
