import { expect, test } from "@playwright/test";
import { createPublicMarket } from "../../lib/public-market";
import type { PublicAssetDetail } from "../../lib/public-market";
import { priceAppreciationMetric } from "../../lib/public-rankings";

const source = "Fechamentos de teste";
const referenceDate = "2026-12-10";
const initialSession = "2025-12-10";
const unit: PublicAssetDetail = {
  asset: { symbol: "GRUP11", name: "Empresa Exemplo", type: "unit" },
  quote: null,
  priceHistory: {
    source,
    referenceDate,
    period: { start: initialSession, end: referenceDate },
    points: [
      { date: initialSession, closeCents: 500, comparableCents: 2000 },
      { date: referenceDate, closeCents: 3000, comparableCents: 3000 },
    ],
  },
};
const fund: PublicAssetDetail = {
  asset: { symbol: "DESD11", name: "Fundo Exemplo", type: "fii" },
  quote: null,
  priceHistory: {
    source,
    referenceDate,
    period: { start: initialSession, end: referenceDate },
    points: [
      { date: initialSession, closeCents: 8000, comparableCents: 4000 },
      { date: referenceDate, closeCents: 3500, comparableCents: 3500 },
    ],
  },
};
const market = createPublicMarket({
  async search() { return []; },
  async asset(ticker) {
    return [unit, fund].find(({ asset }) => asset.symbol === ticker) ?? null;
  },
  async rankings() {
    return [{
      metric: priceAppreciationMetric, source, referenceDate,
      coverage: { stocks: "complete", fiis: "complete" },
      entries: [unit, fund],
    }];
  },
});

test("mostra a valorização em 12 meses nas duas categorias e abre a ficha", async ({ page }) => {
  const rankings = await market.rankings();
  await page.route("**/api/pesquisa/rankings", (route) => route.fulfill({ json: { rankings } }));
  await page.route("**/api/pesquisa/DESD11", async (route) =>
    route.fulfill({ json: await market.asset("DESD11") }));

  await page.goto("/pesquisa");
  const stocks = page.getByRole("region", { name: "Ações (incluindo units)" });
  const funds = page.getByRole("region", { name: "FIIs" });
  await expect(stocks.getByRole("heading", { name: "Maiores valorizações em 12 meses" })).toBeVisible();
  await expect(stocks.getByRole("listitem")).toHaveText([/GRUP11.*Empresa Exemplo.*50,00%/]);
  await expect(funds.getByRole("listitem")).toHaveText([/DESD11.*Fundo Exemplo.*-12,50%/]);
  await expect(funds.getByText("Cobertura parcial.")).toBeVisible();
  await expect(funds.getByText(source)).toBeVisible();
  await expect(funds.locator("time")).toHaveAttribute("datetime", referenceDate);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await funds.getByRole("link", { name: /DESD11/ }).click();
  await expect(page).toHaveURL("/pesquisa/DESD11");
  const indicator = page.getByRole("region", { name: "Valorização em 12 meses" });
  await expect(indicator.getByText("-12,50%")).toBeVisible();
  await expect(indicator.getByText(source)).toBeVisible();
  await expect(indicator.locator("time")).toHaveText(["10/12/2025", "10/12/2026"]);
});
