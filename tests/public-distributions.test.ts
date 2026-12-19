import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicMarket, readPublicAssetDetail } from "../lib/public-market.ts";
import type { PublicAssetDetail } from "../lib/public-market.ts";

const asset = { symbol: "ACAO3", name: "Companhia Teste", type: "stock" } as const;
const source = "Comunicados de teste";
const referenceDate = "2026-12-10";
const complete = { status: "complete", from: "2025-01-01", through: "2026-12-09" } as const;
const dividend = {
  id: "paid-dividend-1",
  type: "dividend",
  grossAmountBrlPerUnit: 0.47156696,
  recordDate: "2026-07-30",
  paymentDate: "2026-09-10",
  source,
  referenceDate: "2026-08-04",
} as const;
const jcp = {
  ...dividend,
  id: "paid-jcp-1",
  type: "jcp",
  grossAmountBrlPerUnit: 0.67407131,
  paymentDate: "2026-11-23",
} as const;

function marketWith(detail: PublicAssetDetail) {
  return createPublicMarket({
    async search() { return []; },
    async asset() { return detail; },
  });
}

test("consulta os pagamentos de uma ação em ordem recente sem alterar datas e valores brutos por unidade", async () => {
  const market = marketWith({
    asset,
    quote: null,
    distributions: { source, referenceDate, coverage: complete, events: [dividend, jcp] },
  });

  assert.deepEqual((await market.asset("ACAO3"))?.distributions, {
    source,
    referenceDate,
    coverage: complete,
    events: [jcp, dividend],
  });
});

test("distingue janela vazia confirmada de histórico indisponível ou parcial", async () => {
  const marketWithHistory = (distributions: PublicAssetDetail["distributions"]) =>
    marketWith({ asset, quote: null, distributions });

  assert.equal((await marketWithHistory(null).asset("ACAO3"))?.distributions, null);

  const history = { source, referenceDate, coverage: complete, events: [] };
  assert.deepEqual((await marketWithHistory(history).asset("ACAO3"))?.distributions, history);

  const partial = { ...history, coverage: { ...complete, status: "partial" as const } };
  assert.deepEqual((await marketWithHistory(partial).asset("ACAO3"))?.distributions, partial);

  const missingCoverage = { ...history, coverage: { ...complete, from: "2026-02-30" } };
  assert.equal((await marketWithHistory(missingCoverage).asset("ACAO3"))?.distributions, null);
});

test("preserva pagamentos verificados e sinaliza cobertura parcial quando há registros inválidos", async () => {
  const market = marketWith({
    asset: { symbol: "FUNX11", name: "Fundo Teste", type: "fii" },
    quote: null,
    distributions: {
      source,
      referenceDate,
      coverage: complete,
      events: [
        { ...jcp, id: "wrong-type" },
        { ...jcp, id: "income", type: "income", grossAmountBrlPerUnit: 1.17 },
        { ...jcp, id: "amortization", type: "amortization", grossAmountBrlPerUnit: 22.48 },
        { ...jcp, id: "expected-only", type: "income", paymentDate: "2026-12-12" },
        { ...jcp, id: "missing-amount", type: "income", grossAmountBrlPerUnit: NaN },
      ],
    },
  });

  const distributions = (await market.asset("FUNX11"))?.distributions;
  assert.equal(distributions?.coverage.status, "partial");
  assert.deepEqual(distributions?.events.map(({ type, grossAmountBrlPerUnit }) =>
    [type, grossAmountBrlPerUnit]), [["amortization", 22.48], ["income", 1.17]]);
});

test("a leitura HTTP rejeita proventos duplicados ou fora de ordem sem corrigir a publicação", () => {
  for (const events of [[dividend, jcp], [jcp, jcp]]) {
    const distributions = { source, referenceDate, coverage: complete, events };
    assert.equal(readPublicAssetDetail({ asset, quote: null, distributions }, "ACAO3")?.distributions, null);
  }
});
