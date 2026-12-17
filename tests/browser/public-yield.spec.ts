import { expect, test } from "@playwright/test";
import { createPublicMarket } from "../../lib/public-market";
import type { PublicAssetDetail } from "../../lib/public-market";

for (const [symbol, type, unit, amount, percent] of [
  ["ACAO3", "stock", "ação", 1.125, "4,50%"],
  ["FUNX11", "fii", "cota", 1.15, "4,60%"],
] as const) {
  test(`explora o DY mensal de ${symbol} com lacunas independentes por unidade`, async ({ page, isMobile }) => {
    const referenceDate = "2026-04-30";
    const payment = {
      source: "Pagamentos", referenceDate, paymentDate: "2026-02-03", recordDate: "2026-01-12",
    };
    const detail: PublicAssetDetail = {
      asset: { symbol, type, name: "Exemplo" }, quote: null,
      monthEndSessions: ["2026-01-30", "2026-02-27", "2026-03-31", referenceDate],
      distributions: {
        source: "Pagamentos", referenceDate,
        coverage: { from: "2025-02-01", through: referenceDate, status: "complete" },
        events: [
          { ...payment, id: "1", type: type === "stock" ? "dividend" : "income", grossAmountBrlPerUnit: amount },
          { ...payment, id: "2", type: "amortization", grossAmountBrlPerUnit: 40 },
        ],
      },
      priceHistory: {
        source: "Pregões", referenceDate, period: { start: "2026-01-01", end: referenceDate },
        points: [
          { date: "2026-02-27", closeCents: 2200, comparableCents: 2200 },
          { date: "2026-03-31", closeCents: null, comparableCents: null },
          { date: referenceDate, closeCents: 2500, comparableCents: 2500 },
        ],
      },
    };
    const market = createPublicMarket({ async search() { return []; }, async asset() { return detail; } });
    await page.route(`**/api/pesquisa/${symbol}`, async (route) => route.fulfill({ json: await market.asset(symbol) }));
    await page.goto(`/pesquisa/${symbol}`);
    const chart = page.getByRole("region", { name: "Histórico de Dividend Yield" });
    await expect(chart).toContainText("Mensal");
    await expect(chart).toContainText("12 meses");
    await expect(chart).toContainText("Pagamentos");
    await expect(chart).toContainText("Pregões");
    const selector = chart.getByRole("combobox", { name: "Unidade" });
    const date = chart.getByRole("slider", { name: "Mês" });
    await expect(date).toHaveAttribute("aria-valuetext", `30/04/2026, ${percent}`);
    await date.press("ArrowLeft");
    await expect(date).toHaveAttribute("aria-valuetext", "31/03/2026, Indisponível");
    if (isMobile) await selector.tap();
    await selector.selectOption({ label: `R$ por ${unit}` });
    await expect(date).toHaveAttribute("aria-valuetext", new RegExp(`31/03/2026, R.\\s${amount.toLocaleString("pt-BR")}`));
    await date.press("Home");
    await expect(date).toHaveAttribute("aria-valuetext", "30/01/2026, Indisponível");
    await selector.selectOption({ label: "%" });
    await expect(date).toHaveAttribute("aria-valuetext", "30/01/2026, Indisponível");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
}
