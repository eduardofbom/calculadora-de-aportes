import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket } from "../lib/public-market.ts";
import type { PublicAssetDetail, PublicAssetType } from "../lib/public-market.ts";
import type { PublicRankingMetric } from "../lib/public-rankings.ts";
import type { PublicDistributionType } from "../lib/public-distributions.ts";

const referenceDate = "2026-12-10";
const closeDate = "2026-12-09";
const from = "2025-12-11";
const paymentsSource = "Proventos de teste";
const pricesSource = "Fechamentos de teste";
const metric = {
  id: "dividend-yield", title: "Maiores Dividend Yields", order: "desc", format: "percent",
} satisfies PublicRankingMetric;

function payment(type: PublicDistributionType, amount: number, paymentDate: string, recordDate = "2025-11-01") {
  return {
    id: type + paymentDate, type, grossAmountBrlPerUnit: amount, paymentDate, recordDate,
    source: paymentsSource, referenceDate,
  };
}

function candidate(symbol: string, type: PublicAssetType, paymentAmount: number, closeCents: number | null = 1000) {
  return {
    asset: { symbol, type, name: symbol },
    quote: { cents: 500, time: `${referenceDate}T20:00:00.000Z`, source: pricesSource },
    distributions: {
      source: paymentsSource, referenceDate: "2026-12-11",
      coverage: { from: "2025-12-01", through: "2026-12-11", status: "complete" as const },
      events: paymentAmount > 0 ? [payment(type === "fii" ? "income" : "dividend", paymentAmount, from)] : [],
    },
    priceHistory: {
      source: pricesSource, referenceDate,
      period: { start: from, end: referenceDate },
      points: [
        { date: closeDate, closeCents, comparableCents: 250 },
        { date: referenceDate, closeCents: null, comparableCents: 300 },
      ],
    },
  };
}

function marketFor(entries: PublicAssetDetail[]) {
  return createPublicMarket({
    async search() { return []; },
    async asset(ticker) { return entries.find(({ asset }) => asset.symbol === ticker) ?? null; },
    async rankings() {
      return [{ metric, source: "Dados de teste", referenceDate, coverage: { stocks: "complete", fiis: "complete" }, entries }];
    },
  });
}

test("classifica o DY de ações, units e FIIs pelos proventos brutos pagos na janela e pelo último fechamento válido", async () => {
  const unit = candidate("UNIT11", "unit", 1);
  unit.distributions.events.push(
    payment("jcp", 1, referenceDate),
    payment("amortization", 50, referenceDate),
    payment("dividend", 5, "2025-12-10"),
    payment("dividend", 7, "2026-12-11"),
  );
  const fund = candidate("FUND11", "fii", 1.5);
  fund.distributions.events.push(payment("amortization", 20, referenceDate));
  const entries = [
    fund, candidate("QUAT3", "stock", 0.5), candidate("INVA11", "fii", 2, 0),
    candidate("PRIM3", "stock", 4), candidate("QUIN3", "stock", 0), unit,
    candidate("TERC3", "stock", 1.5), candidate("SEXT3", "stock", 0),
  ];
  const market = marketFor(entries);

  const [stocks, funds] = await market.rankings();
  assert.equal(stocks.referenceDate, referenceDate);
  assert.equal(stocks.coverage, "complete");
  assert.deepEqual(stocks.items.map(({ position, asset, value }) => [position, asset.symbol, value]), [
    [1, "PRIM3", 0.4], [2, "UNIT11", 0.2], [3, "TERC3", 0.15], [4, "QUAT3", 0.05], [5, "QUIN3", 0],
  ]);
  assert.equal(funds.coverage, "partial");
  assert.deepEqual(funds.items.map(({ asset, value }) => [asset.symbol, value]), [["FUND11", 0.15]]);
  assert.deepEqual((await market.asset("UNIT11"))?.dividendYield, {
    value: 0.2, coverage: "complete", referenceDate, closeDate, source: `${paymentsSource} · ${pricesSource}`,
  });
  assert.equal((await market.asset("QUIN3"))?.dividendYield?.value, 0);
  assert.equal((await market.asset("INVA11"))?.dividendYield?.value, null);
});

test("informa as fontes dos pagamentos e fechamentos de cada categoria do ranking", async () => {
  const stock = candidate("ABCD3", "stock", 1);
  const unit = candidate("UNIT11", "unit", 2);
  unit.priceHistory.source = "Outra bolsa de teste";
  const [stocks, funds] = await marketFor([stock, unit, candidate("FUND11", "fii", 1)]).rankings();
  assert.equal(stocks.source, "Proventos de teste · Outra bolsa de teste · Fechamentos de teste");
  assert.equal(funds.source, "Proventos de teste · Fechamentos de teste");
});
