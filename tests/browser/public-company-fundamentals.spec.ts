import { expect, test } from "@playwright/test";
import type { PublicAsset } from "../../lib/public-market";

const stock: PublicAsset = { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" };
const unit: PublicAsset = { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" };
const fund: PublicAsset = { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" };
const companyFundamentals = {
  sector: "Bens industriais",
  source: "Origem controlada dos fundamentos",
  referenceDate: "2026-09-30",
  priceToEarnings: 12.5,
  returnOnEquity: 0.15,
  netMargin: 0,
  netDebtToEbitda: 1.75,
};

test("exibe setor e fundamentos agrupados com fonte e referência na ficha pública de ação e unit", async ({ page }) => {
  await page.route("**/api/pesquisa/ACAO3", (route) =>
    route.fulfill({ json: { asset: stock, quote: null, companyFundamentals } }));
  await page.route("**/api/pesquisa/UNIT11", (route) =>
    route.fulfill({
      json: {
        asset: unit,
        quote: null,
        companyFundamentals: {
          ...companyFundamentals,
          sector: "Energia elétrica",
          priceToEarnings: -5.25,
          returnOnEquity: null,
          netMargin: 0.073,
          netDebtToEbitda: undefined,
        },
      },
    }));
  await page.route("**/api/pesquisa/FUNX11", (route) =>
    route.fulfill({ json: { asset: fund, quote: null, companyFundamentals } }));

  for (const [asset, sector, values] of [
    [stock, "Bens industriais", ["12,50×", "15,00%", "0,00%", "1,75×"]],
    [unit, "Energia elétrica", ["-5,25×", "Indisponível", "7,30%", "Indisponível"]],
  ] as const) {
    await page.goto(`/pesquisa/${asset.symbol}`);
    const fundamentals = page.getByRole("region", { name: "Fundamentos empresariais" });
    await expect(fundamentals.getByText("Setor", { exact: true })).toBeVisible();
    await expect(fundamentals.getByText(sector)).toBeVisible();
    await expect(fundamentals.getByText("Origem controlada dos fundamentos")).toBeVisible();
    await expect(fundamentals.getByText("30/09/2026")).toHaveAttribute("datetime", "2026-09-30");
    for (const [index, name] of ["P/L", "ROE", "Margem líquida", "Dívida líquida/EBITDA"].entries()) {
      const card = fundamentals.getByRole("region", { name, exact: true });
      await expect(card.getByText(values[index], { exact: true })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  }

  await page.goto("/pesquisa/FUNX11");
  await expect(page.getByRole("heading", { name: "FUNX11" })).toBeVisible();
  await expect(page.getByText("FII", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Fundamentos empresariais" })).toHaveCount(0);
});
