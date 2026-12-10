import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isQuantity, money, parseContribution, restoreSimulation, summarize,
} from "../lib/calculator.ts";
import type { Position } from "../lib/calculator.ts";

const position: Position = {
  symbol: "PETR4", name: "Petrobras", type: "stock", quantity: 2, quote: { cents: 10000, time: null }, stale: false,
};

test("entrada em reais aceita centavos, zero e separadores válidos", () => {
  assert.deepEqual(parseContribution(""), { state: "empty" });
  assert.deepEqual(parseContribution("0"), { state: "valid", cents: 0n });
  assert.deepEqual(parseContribution("1.123,45"), { state: "valid", cents: 112345n });
  assert.deepEqual(parseContribution("15.2"), { state: "valid", cents: 1520n });
  for (const input of ["-1", "2,111", "bananas", "1,2,3", "1e5"]) {
    assert.deepEqual(parseContribution(input), { state: "invalid" });
  }
});

test("valida os limites da quantidade", () => {
  for (const quantity of [0, 100]) assert.equal(isQuantity(quantity), true);
  for (const quantity of [-1, 101, 1.5, NaN]) assert.equal(isQuantity(quantity), false);
});

test("calcula o saldo em centavos e mantém os estados negativo e parcial", () => {
  const second = { ...position, symbol: "MXRF11", quantity: 3, quote: { cents: 5000, time: null } };
  const missing = { ...position, symbol: "VALE3", quantity: 1, quote: null };
  const normal = summarize({ contribution: "500,00", positions: [position, second] });
  assert.equal(normal.allocated, 35000n);
  assert.equal(normal.remaining, 15000n);
  const partial = summarize({ contribution: "500,00", positions: [{ ...position, quantity: 4 }, second, missing] });
  assert.equal(partial.partial, true);
  assert.equal(partial.exceeded, true);
  assert.equal(money(partial.remaining!), "−R$ 50,00");
  assert.equal(summarize({ contribution: "", positions: [second, { ...missing, quantity: 0 }] }).partial, false);
  assert.equal(summarize({ contribution: "-1", positions: [second] }).remaining, null);
});

test("restauração valida objetos, remove duplicatas e preserva cotação", () => {
  const stale = { ...position, stale: true, quote: { cents: 10000, time: "2026-12-10T14:00:00Z" } };
  const data = { version: 1, contribution: "500,00", positions: [stale, stale, { ...position, symbol: "VALE3", quantity: 200 }] };
  assert.deepEqual(restoreSimulation(JSON.stringify(data)), { contribution: "500,00", positions: [stale] });
  assert.deepEqual(restoreSimulation("corrompido"), { contribution: "", positions: [] });
  assert.deepEqual(restoreSimulation('{"version":2}'), { contribution: "", positions: [] });
});
