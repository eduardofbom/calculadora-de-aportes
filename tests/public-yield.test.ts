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

test("DY anual soma cinco anos de pagamentos até cada fechamento anual, sem anualizar", async () => {
  const detail: PublicAssetDetail = {
    ...stock,
    yearEndSessions: ["2023-12-28", "2024-12-30", "2025-12-30"],
    distributions: {
      source, referenceDate,
      coverage: { status: "complete", from: "2019-12-31", through: referenceDate },
      events: [
        { ...payment("dividend", "2020-12-30", 5), recordDate: "2020-12-01" },
        { ...payment("dividend", "2020-12-31", 2), recordDate: "2020-12-01" },
        payment("jcp", "2025-12-30", 1),
        payment("amortization", "2025-12-15", 12),
        payment("dividend", "2026-01-02", 8),
      ],
    },
    priceHistory: {
      source, referenceDate, period: { start: "2024-12-01", end: referenceDate },
      points: [
        { date: "2024-12-27", closeCents: 2000, comparableCents: 2000 },
        { date: "2025-12-30", closeCents: 2500, comparableCents: 1000 },
      ],
    },
  };
  const market = createPublicMarket({ async search() { return []; }, async asset() { return detail; } });
  assert.deepEqual((await market.asset("ACAO3"))?.annualYield, [
    { date: "2023-12-28", amount: null, ratio: null },
    { date: "2024-12-30", amount: 7, ratio: null },
    { date: "2025-12-30", amount: 3, ratio: 0.12 },
  ]);
});

test("DY anual de FII distingue zero confirmado, cobertura parcial e calendário inválido", async () => {
  const date = "2025-12-30";
  const detail: PublicAssetDetail = {
    asset: { symbol: "FUNX11", name: "Fundo", type: "fii" }, quote: null,
    yearEndSessions: [date],
    distributions: {
      source, referenceDate,
      coverage: { status: "complete", from: "2020-12-31", through: referenceDate },
      events: [payment("amortization", "2025-11-14", 10)],
    },
    priceHistory: {
      source, referenceDate, period: { start: date, end: date },
      points: [{ date, closeCents: 2000, comparableCents: 2000 }],
    },
  };
  const market = createPublicMarket({ async search() { return []; }, async asset() { return detail; } });
  assert.deepEqual((await market.asset("FUNX11"))?.annualYield, [{ date, amount: 0, ratio: 0 }]);
  detail.distributions!.coverage.status = "partial";
  assert.deepEqual((await market.asset("FUNX11"))?.annualYield, [{ date, amount: null, ratio: null }]);
  detail.yearEndSessions = ["2023-12-28", date];
  assert.deepEqual((await market.asset("FUNX11"))?.annualYield, []);
  detail.yearEndSessions = ["2025-11-28"];
  assert.deepEqual((await market.asset("FUNX11"))?.annualYield, []);
});
