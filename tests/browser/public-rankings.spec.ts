import { expect, test } from "@playwright/test";
import type { PublicAsset } from "../../lib/public-market";

const source = "Fundamentos de teste";
const referenceDate = "2026-12-10";
const unit: PublicAsset = { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" };
const stock: PublicAsset = { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" };
const fund: PublicAsset = { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" };
const metric = { id: "price-to-book", title: "Menores P/VP", order: "asc", format: "multiple" };

test("vê os menores P/VP antes de buscar e abre a mesma ficha pelo ranking e pela busca", async ({ page }) => {
  await page.route("**/api/pesquisa/rankings", (route) => route.fulfill({ json: { rankings: [
    { metric, category: "stocks", source, referenceDate, coverage: "partial", items: [
      { position: 1, asset: unit, value: 0.82 },
      { position: 2, asset: stock, value: 1.37 },
    ] },
    { metric, category: "fiis", source, referenceDate, coverage: "partial", items: [
      { position: 1, asset: fund, value: 0.91 },
    ] },
  ] } }));
  await page.route("**/api/pesquisa?*", (route) => route.fulfill({ json: { assets: [unit] } }));
  await page.route("**/api/pesquisa/UNIT11", (route) => route.fulfill({ json: {
    asset: unit, quote: null, priceToBook: { value: 0.82, source, referenceDate },
  } }));

  await page.goto("/pesquisa");
  const stocks = page.getByRole("region", { name: "Ações (incluindo units)" });
  const funds = page.getByRole("region", { name: "FIIs" });
  await expect(stocks.getByRole("heading", { name: "Menores P/VP" })).toBeVisible();
  await expect(stocks.getByRole("listitem")).toHaveText([
    /UNIT11.*Energia Exemplo.*0,82×/,
    /ACAO3.*Companhia Exemplo.*1,37×/,
  ]);
  await expect(funds.getByRole("listitem")).toHaveText([/FUNX11.*Fundo Exemplo.*0,91×/]);
  await expect(funds.getByText("Cobertura parcial.")).toBeVisible();
  await expect(stocks.locator("time")).toHaveAttribute("datetime", referenceDate);
  await expect(stocks.getByText("10/12/2026")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await stocks.getByRole("link", { name: /UNIT11/ }).click();
  await expect(page).toHaveURL("/pesquisa/UNIT11");
  await expect(page.getByRole("heading", { name: "UNIT11" })).toBeVisible();
  const indicator = page.getByRole("region", { name: "P/VP" });
  await expect(indicator.getByText("0,82×")).toBeVisible();
  await expect(indicator.getByText(source)).toBeVisible();
  await expect(indicator.locator("time")).toHaveAttribute("datetime", referenceDate);

  await page.getByRole("link", { name: "Pesquisa de ativos" }).click();
  await page.getByRole("searchbox", { name: "Nome ou ticker" }).fill("UNIT11");
  await page.getByRole("button", { name: "Buscar" }).click();
  await page.getByRole("list", { name: "Resultados da pesquisa" }).getByRole("link", { name: /UNIT11/ }).click();
  await expect(page).toHaveURL("/pesquisa/UNIT11");
  await expect(indicator.getByText("0,82×")).toBeVisible();
});
