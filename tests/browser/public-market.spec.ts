import { expect, test } from "@playwright/test";
import type { PublicAsset, PublicAssetDetail } from "../../lib/public-market";

const date = "2026-12-10T20:00:00.000Z";
const assets: PublicAsset[] = [
  { symbol: "ACAO3", name: "Companhia Exemplo", type: "stock" },
  { symbol: "UNIT11", name: "Energia Exemplo", type: "unit" },
  { symbol: "FUNX11", name: "Fundo Exemplo", type: "fii" },
];
const quotes: PublicAssetDetail["quote"][] = [
  { cents: 2523, time: date, source: "Fonte de teste" },
  { cents: 0, time: date, source: "Fonte de teste" },
  null,
];

test("pesquisa por nome e ticker e abre fichas públicas de ação, unit e FII", async ({ page }) => {
  await page.route("**/api/pesquisa?*", (route) => {
    const term = new URL(route.request().url()).searchParams.get("q")?.toLowerCase() ?? "";
    return route.fulfill({ json: { assets: assets.filter((asset) =>
      asset.name.toLowerCase().includes(term) || asset.symbol.toLowerCase() === term) } });
  });
  await page.route("**/api/pesquisa/*", (route) => {
    const symbol = new URL(route.request().url()).pathname.split("/").at(-1);
    const index = assets.findIndex((asset) => asset.symbol === symbol);
    return index < 0
      ? route.fulfill({ status: 404 })
      : route.fulfill({ json: { asset: assets[index], quote: quotes[index] } });
  });

  await page.goto("/");
  await page.getByRole("link", { name: "Pesquisa de ativos" }).click();
  await expect(page.getByRole("heading", { name: "Pesquisa de ativos" })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Nome ou ticker" });
  await search.fill("Exemplo");
  await search.press("Enter");
  await expect(page.getByRole("link", { name: /ACAO3.*Companhia Exemplo.*Ação/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /UNIT11.*Energia Exemplo.*Unit/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /FUNX11.*Fundo Exemplo.*FII/ })).toBeVisible();

  const classes = ["Ação", "Unit", "FII"];
  for (const [index, asset] of assets.entries()) {
    if (index > 0) {
      await page.getByRole("link", { name: "Pesquisa de ativos" }).click();
      await search.fill(asset.symbol);
      await page.getByRole("button", { name: "Buscar" }).click();
    }
    await page.getByRole("link", { name: new RegExp(asset.symbol) }).click();
    await expect(page).toHaveURL(`/pesquisa/${asset.symbol}`);
    await expect(page.getByRole("heading", { name: asset.symbol })).toBeVisible();
    await expect(page.getByText(asset.name, { exact: true })).toBeVisible();
    await expect(page.getByText(classes[index], { exact: true })).toBeVisible();
    const quote = page.getByRole("region", { name: "Última cotação" });
    if (index < 2) {
      await expect(quote.getByText(index === 0 ? "R$ 25,23" : "R$ 0,00")).toBeVisible();
      await expect(quote.locator("time")).toHaveAttribute("datetime", date);
      await expect(quote.getByText("Fonte de teste")).toBeVisible();
    } else {
      await expect(quote.getByText("Indisponível", { exact: true }).first()).toBeVisible();
      await expect(quote.locator("time")).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  await page.getByRole("link", { name: "Calculadora de Aportes" }).click();
  await expect(page.getByLabel("Valor do aporte")).toBeVisible();
});

test("explora fechamentos datados e encontra a lacuna no gráfico da ficha", async ({ page, isMobile }) => {
  await page.route("**/api/pesquisa/ACAO3", (route) => route.fulfill({
    json: {
      asset: assets[0], quote: quotes[0], priceHistory: {
        source: "Fonte histórica de teste",
        referenceDate: "2026-12-11",
        period: { start: "2025-12-10", end: "2026-12-10" },
        points: [
          { date: "2025-12-10", closeCents: 4000, comparableCents: 2000 },
          { date: "2026-12-09", closeCents: null, comparableCents: null },
          { date: "2026-12-10", closeCents: 2523, comparableCents: 2523 },
        ],
      },
    } satisfies PublicAssetDetail,
  }));
  await page.route("**/api/pesquisa/FUNX11", (route) => route.fulfill({
    json: { asset: assets[2], quote: null },
  }));

  await page.goto("/pesquisa/ACAO3");
  const history = page.getByRole("region", { name: "Histórico de preços" });
  await expect(history.getByText("Fonte histórica de teste")).toBeVisible();
  await expect(history.getByText("11/12/2026")).toBeVisible();
  await expect(history.getByText(/10\/12\/2025.*10\/12\/2026/)).toBeVisible();
  const date = history.getByRole("slider", { name: "Pregão" });
  await expect(history.getByRole("strong")).toHaveText("R$ 25,23");
  if (isMobile) await date.tap();
  else await date.press("ArrowLeft");
  await expect(date).toHaveAttribute("aria-valuetext", "09/12/2026, Indisponível");
  await expect(history.getByText("Indisponível", { exact: true })).toBeVisible();
  await date.press("ArrowLeft");
  await expect(date).toHaveAttribute("aria-valuetext", "10/12/2025, R$ 40,00");
  await expect(history.getByRole("strong")).toHaveText("R$ 40,00");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.goto("/pesquisa/FUNX11");
  await expect(history.getByText("Indisponível", { exact: true })).toBeVisible();
  await expect(history.getByRole("slider")).toHaveCount(0);
});

test("preserva a data civil da cotação e converte instantes para São Paulo", async ({ page }) => {
  for (const [time, expected] of [["2026-12-10", "10/12/2026"], ["2026-12-10T01:00:00Z", "09/12/2026"]]) {
    await page.route("**/api/pesquisa/ACAO3", (route) => route.fulfill({
      json: { asset: assets[0], quote: { cents: 100, source: "Teste", time } },
    }));
    await page.goto("/pesquisa/ACAO3");
    await expect(page.getByRole("region", { name: "Última cotação" }).locator("time")).toHaveText(expected);
  }
});

test("agrupa os quatro indicadores comuns mesmo com blocos opcionais inválidos", async ({ page }) => {
  await page.route("**/api/pesquisa/ACAO3", (route) => route.fulfill({
    json: {
      asset: assets[0], quote: quotes[0], monthlyYield: [{}], distributions: { events: [] },
      dividendYield: { source: "Inválida", referenceDate: "2026-12-10", value: 0.3 },
      priceAppreciation: { source: "Inválida", referenceDate: "2026-12-10", value: 0.5 },
    },
  }));
  await page.goto("/pesquisa/ACAO3");
  const group = page.getByRole("region", { name: "Indicadores comuns" });
  for (const name of ["Dividend Yield", "P/VP", "Valorização em 12 meses", "Valor de mercado"]) {
    await expect(group.getByRole("region", { name, exact: true })).toContainText("Indisponível");
  }
  await expect(group).not.toContainText("Inválida");
});
