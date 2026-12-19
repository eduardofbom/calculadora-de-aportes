import { expect, test } from "@playwright/test";
import { createPublicMarket } from "../../lib/public-market";
import type { PublicAssetDetail, PublicAssetType } from "../../lib/public-market";
import { dividendYieldMetric } from "../../lib/public-rankings";

const referenceDate = "2026-12-10";
const closeDate = "2026-12-09";
const source = "Dados de teste";

function assetDetail(symbol: string, name: string, type: PublicAssetType, amount: number): PublicAssetDetail {
  return {
    asset: { symbol, name, type },
    quote: null,
    distributions: {
      source: "Proventos de teste", referenceDate,
      coverage: { status: "complete", from: "2025-12-11", through: referenceDate },
      events: [{
        id: "pagamento", type: type === "fii" ? "income" : "jcp", grossAmountBrlPerUnit: amount,
        recordDate: "2026-11-18", paymentDate: "2026-12-01", source, referenceDate,
      }],
    },
    priceHistory: {
      source: "Fechamentos de teste", referenceDate,
      period: { start: closeDate, end: referenceDate },
      points: [{ date: closeDate, closeCents: 2000, comparableCents: null }],
    },
  };
}

const unit = assetDetail("UNIT11", "Energia Exemplo", "unit", 2.5);
const fund = assetDetail("FUND11", "Fundo Exemplo", "fii", 0);
const incomplete = assetDetail("LACU11", "Fundo Parcial", "fii", 12);
incomplete.distributions!.coverage.from = "2026-01-01";
const entries = [unit, fund, incomplete];
const market = createPublicMarket({
  async search() { return []; },
  async asset(ticker) { return entries.find(({ asset }) => asset.symbol === ticker) ?? null; },
  async rankings() {
    return [{
      metric: dividendYieldMetric, source, referenceDate,
      coverage: { stocks: "complete", fiis: "complete" },
      entries,
    }];
  },
});

test("exibe o ranking por Dividend Yield nas duas categorias e abre a ficha com o mesmo valor", async ({ page }) => {
  await page.route("**/api/pesquisa/rankings", async (route) => route.fulfill({ json: { rankings: await market.rankings() } }));
  for (const { asset } of entries) {
    await page.route(`**/api/pesquisa/${asset.symbol}`, async (route) =>
      route.fulfill({ json: await market.asset(asset.symbol) }));
  }

  await page.goto("/pesquisa");
  const stocks = page.getByRole("region", { name: "Ações (incluindo units)" });
  const funds = page.getByRole("region", { name: "FIIs" });
  await expect(stocks.getByRole("heading", { name: "Maiores Dividend Yields" })).toBeVisible();
  await expect(stocks.getByText("Fonte Proventos de teste · Fechamentos de teste")).toBeVisible();
  await expect(stocks.getByRole("listitem")).toHaveText([/UNIT11.*Energia Exemplo.*12,50%/]);
  await expect(funds.getByRole("listitem")).toHaveText([/FUND11.*Fundo Exemplo.*0,00%/]);
  await expect(funds.getByText("Cobertura parcial.")).toBeVisible();
  await expect(funds.locator("time")).toHaveAttribute("datetime", referenceDate);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await stocks.getByRole("link", { name: /UNIT11/ }).click();
  await expect(page).toHaveURL("/pesquisa/UNIT11");
  const indicator = page.getByRole("region", { name: "Dividend Yield", exact: true });
  await expect(indicator.getByText("12,50%")).toBeVisible();
  await expect(indicator.getByText("Proventos de teste · Fechamentos de teste")).toBeVisible();
  await expect(indicator.locator(`time[datetime="${referenceDate}"]`)).toBeVisible();
  await expect(indicator.locator(`time[datetime="${closeDate}"]`)).toBeVisible();
  await expect(indicator.getByText("Cobertura completa.")).toBeVisible();

  await page.goto("/pesquisa/LACU11");
  await expect(indicator.getByText("Indisponível", { exact: true })).toBeVisible();
  await expect(indicator.getByText("Cobertura parcial.")).toBeVisible();
});
