import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";
import type { PublicAssetDetail } from "../lib/public-market.ts";
import type { PublicDistributionType } from "../lib/public-distributions.ts";

const source = "Amostra";
const referenceDate = "2026-03-31";
function payment(type: PublicDistributionType, paymentDate: string, grossAmountBrlPerUnit: number) {
  return { id: paymentDate, type, paymentDate, recordDate: "2025-01-02", grossAmountBrlPerUnit, source, referenceDate };
}

const stock: PublicAssetDetail = {
  asset: { symbol: "ACAO3", name: "Empresa", type: "stock" },
  quote: null,
  monthEndSessions: ["2026-01-30", "2026-02-27", "2026-03-31"],
  distributions: {
    source, referenceDate,
    coverage: { status: "complete", from: "2025-01-31", through: referenceDate },
    events: [
      payment("dividend", "2025-02-27", 1),
      payment("jcp", "2025-02-28", 0.125),
      payment("dividend", "2026-02-27", 0.375),
      payment("amortization", "2026-03-02", 10),
    ],
  },
  priceHistory: {
    source, referenceDate, period: { start: "2026-01-01", end: referenceDate },
    points: [
      { date: "2026-01-30", closeCents: 2500, comparableCents: 1250 },
      { date: "2026-02-26", closeCents: 2500, comparableCents: 2500 },
      { date: "2026-02-27", closeCents: null, comparableCents: null },
      { date: "2026-03-31", closeCents: 1500, comparableCents: 1500 },
    ],
  },
};

async function monthly(detail: PublicAssetDetail) {
  const market = createPublicMarket({ async search() { return []; }, async asset() { return detail; } });
  return (await market.asset(detail.asset.symbol))?.monthlyYield;
}

test("soma dividendos e JCP pagos na janela móvel e usa apenas o fechamento do último pregão", async () => {
  assert.deepEqual(await monthly(stock), [
    { date: "2026-01-30", amount: 1.125, ratio: 0.045 },
    { date: "2026-02-27", amount: 0.5, ratio: null },
    { date: "2026-03-31", amount: 0.375, ratio: 0.025 },
  ]);
});

test("FII mantém zero confirmado e rendimentos sem cotação e separa lacunas de cobertura", async () => {
  const fund: PublicAssetDetail = {
    ...stock,
    asset: { symbol: "FUNX11", name: "Fundo", type: "fii" },
    priceHistory: null,
    distributions: {
      source, referenceDate,
      coverage: { status: "complete", from: "2025-02-28", through: referenceDate },
      events: [payment("amortization", "2026-02-27", 30), payment("income", "2026-03-05", 1.15)],
    },
  };
  assert.deepEqual(await monthly(fund), [
    { date: "2026-01-30", amount: null, ratio: null },
    { date: "2026-02-27", amount: 0, ratio: null },
    { date: "2026-03-31", amount: 1.15, ratio: null },
  ]);
  assert.deepEqual(await monthly({ ...fund, monthEndSessions: ["2026-01-30", "2026-03-31"] }), []);
});

test("a ficha calcula a série com os dados normalizados e não aceita DY pronto sem calendário", async () => {
  const reported = [{ date: referenceDate, amount: 3, ratio: 0.15 }];
  assert.deepEqual(await monthly({ ...stock, monthEndSessions: undefined, monthlyYield: reported }), []);
});

test("em fevereiro bissexto ajusta o início, preserva a soma com preço zero e recusa cobertura parcial", async () => {
  const end = "2024-02-29";
  const detail: PublicAssetDetail = {
    ...stock, monthEndSessions: [end],
    priceHistory: {
      source, referenceDate, period: { start: end, end },
      points: [{ date: end, closeCents: 0, comparableCents: 1000 }],
    },
    distributions: {
      source, referenceDate,
      coverage: { from: "2023-03-01", through: end, status: "complete" },
      events: [{ ...payment("dividend", "2023-03-01", 0.125), recordDate: "2023-02-03" }],
    },
  };
  assert.deepEqual(await monthly(detail), [{ date: end, amount: 0.125, ratio: null }]);
  const partial = { ...detail.distributions!, coverage: { from: "2023-03-01", through: end, status: "partial" as const } };
  assert.deepEqual(await monthly({ ...detail, distributions: partial }), [{ date: end, amount: null, ratio: null }]);
});
