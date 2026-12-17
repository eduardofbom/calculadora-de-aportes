import { expect, test } from "@playwright/test";

test("consulta a ficha de FIIs com vacância aplicável e inaplicável", async ({ page }) => {
  const report = { source: "Informe mensal de teste", referenceDate: "2026-11-30" };
  const vacancyReport = { source: "Relatório da carteira", referenceDate: "2026-11-15" };
  await page.route("**/api/pesquisa/FUNX11", (route) => route.fulfill({
    json: {
      asset: { symbol: "FUNX11", name: "Fundo Logístico Exemplo", type: "fii" },
      quote: null,
      fiiFundamentals: {
        segment: { ...report, value: "Logística" },
        portfolioType: "Tijolo",
        bookValuePerShare: { ...report, value: 121.34 },
        netAssets: { ...report, value: 987654321.09 },
        averageDailyLiquidity: { source: "Volume de teste", referenceDate: "2026-12-10", value: 0 },
        physicalVacancy: { applicability: "applicable", indicator: { ...vacancyReport, value: 0 } },
      },
    },
  }));
  await page.route("**/api/pesquisa/FUNR11", (route) => route.fulfill({
    json: {
      asset: { symbol: "FUNR11", name: "Fundo de Recebíveis Exemplo", type: "fii" },
      quote: null,
      fiiFundamentals: {
        segment: { ...report, value: "Títulos e Valores Mobiliários" },
        averageDailyLiquidity: null,
        physicalVacancy: { applicability: "not-applicable", ...vacancyReport },
      },
    },
  }));

  await page.goto("/pesquisa/FUNX11");
  await expect(page.getByRole("heading", { name: "FUNX11" })).toBeVisible();
  const category = page.getByRole("region", { name: "Classificação do fundo" });
  const fundamentals = page.getByRole("region", { name: "Fundamentos do FII" });
  await expect(category.getByText("Segmento", { exact: true })).toBeVisible();
  await expect(category.getByText("Logística", { exact: true })).toBeVisible();
  await expect(category.getByText("Tijolo", { exact: true })).toHaveCount(0);
  await expect(category.getByText(report.source)).toBeVisible();
  await expect(category.getByText("30/11/2026")).toHaveAttribute("datetime", report.referenceDate);
  await expect(fundamentals.getByRole("region", { name: "Valor patrimonial por cota" })).toContainText("R$ 121,34");
  await expect(fundamentals.getByRole("region", { name: "Patrimônio líquido" })).toContainText("R$ 987.654.321,09");
  const liquidity = fundamentals.getByRole("region", { name: "Liquidez diária média" });
  await expect(liquidity).toContainText("R$ 0,00");
  await expect(liquidity.getByText("Volume de teste")).toBeVisible();
  await expect(liquidity.getByText("10/12/2026")).toHaveAttribute("datetime", "2026-12-10");
  const vacancy = fundamentals.getByRole("region", { name: "Vacância física" });
  await expect(vacancy.getByText("0,00%")).toBeVisible();
  await expect(vacancy.getByText(vacancyReport.source)).toBeVisible();
  await expect(vacancy.getByText("15/11/2026")).toHaveAttribute("datetime", vacancyReport.referenceDate);
  await expect(page.getByRole("heading", { name: /^(P\/L|ROE|Margem líquida|Dívida líquida\/EBITDA)$/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.goto("/pesquisa/FUNR11");
  await expect(category.getByText("Títulos e Valores Mobiliários")).toBeVisible();
  await expect(liquidity).toContainText("Indisponível");
  await expect(vacancy.getByText("Não se aplica", { exact: true })).toBeVisible();
  await expect(vacancy.getByText(vacancyReport.source)).toBeVisible();
  await expect(vacancy.getByText("15/11/2026")).toHaveAttribute("datetime", vacancyReport.referenceDate);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});
