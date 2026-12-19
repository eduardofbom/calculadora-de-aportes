import { expect, test } from "@playwright/test";
import { createPublicMarket } from "../../lib/public-market";
import type { PublicRankingEntry } from "../../lib/public-rankings";
import { marketCapitalizationMetric } from "../../lib/public-rankings";

const source = "Valores de teste";
const referenceDate = "2026-12-10";
const companyValue = { value: 8_540_000_000, source, referenceDate };
const fundValue = { value: 725_001_250, source, referenceDate };
const entries: PublicRankingEntry[] = [
  {
    asset: { symbol: "ALFA3", name: "Companhia Exemplo", type: "stock" },
    entityId: "company-one",
    averageDailyTradingValueBrl: 30_000,
    marketCapitalization: companyValue,
  },
  {
    asset: { symbol: "ALFA11", name: "Companhia Exemplo", type: "unit" },
    entityId: "company-one",
    averageDailyTradingValueBrl: 412_000,
    marketCapitalization: companyValue,
  },
  {
    asset: { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" },
    entityId: "fund-one",
    marketCapitalization: fundValue,
  },
];

const market = createPublicMarket({
  async search() { return []; },
  async asset(symbol) {
    const entry = entries.find(({ asset }) => asset.symbol === symbol);
    return entry ? { asset: entry.asset, quote: null, marketCapitalization: entry.marketCapitalization } : null;
  },
  async rankings() {
    return [{
      metric: marketCapitalizationMetric, source, referenceDate,
      coverage: { stocks: "complete", fiis: "complete" }, entries,
    }];
  },
});

test("exibe o valor de mercado nas duas categorias e abre a ficha do representante", async ({ page }) => {
  const rankings = await market.rankings();
  await page.route("**/api/pesquisa/rankings", (route) => route.fulfill({ json: { rankings } }));
  await page.route("**/api/pesquisa/ALFA11", async (route) =>
    route.fulfill({ json: await market.asset("ALFA11") }));
  await page.route("**/api/pesquisa/FUNX11", async (route) =>
    route.fulfill({ json: await market.asset("FUNX11") }));

  await page.goto("/pesquisa");
  const stocks = page.getByRole("region", { name: "Ações (incluindo units)" });
  const funds = page.getByRole("region", { name: "FIIs" });
  await expect(stocks.getByRole("heading", { name: "Maiores valores de mercado" })).toBeVisible();
  await expect(funds.getByRole("heading", { name: "Maiores valores de mercado" })).toBeVisible();
  await expect(stocks.getByRole("listitem")).toHaveText([/ALFA11.*Companhia Exemplo.*R\$\s8\.540\.000\.000,00/]);
  await expect(funds.getByRole("listitem")).toHaveText([/FUNX11.*Fundo Exemplo.*R\$\s725\.001\.250,00/]);
  await expect(stocks.getByText("Cobertura parcial.")).toBeVisible();
  await expect(stocks.getByText(source)).toBeVisible();
  await expect(stocks.locator("time")).toHaveAttribute("datetime", referenceDate);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  for (const [list, ticker, value] of [
    [stocks, "ALFA11", /R\$\s8\.540\.000\.000,00/],
    [funds, "FUNX11", /R\$\s725\.001\.250,00/],
  ] as const) {
    await list.getByRole("link", { name: new RegExp(ticker) }).click();
    await expect(page).toHaveURL("/pesquisa/" + ticker);
    const card = page.getByRole("region", { name: "Valor de mercado" });
    await expect(card.getByText(value)).toBeVisible();
    await expect(card.getByText(source)).toBeVisible();
    await expect(card.locator("time")).toHaveAttribute("datetime", referenceDate);
    await page.goBack();
  }
});
