import { expect, test } from "@playwright/test";
import type { PublicDistributionHistory } from "../../lib/public-distributions";

const history = {
  source: "Arquivo de comunicados",
  referenceDate: "2026-12-10",
  coverage: { status: "complete", from: "2025-01-01", through: "2026-12-09" },
  events: [
    {
      id: "payment-1",
      type: "dividend",
      grossAmountBrlPerUnit: 0.47156696,
      recordDate: "2026-07-30",
      paymentDate: "2026-09-10",
      source: "Comunicado 1",
      referenceDate: "2026-08-04",
    },
    {
      id: "payment-2",
      type: "jcp",
      grossAmountBrlPerUnit: 0.67407131,
      recordDate: "2026-07-30",
      paymentDate: "2026-11-23",
      source: "Comunicado 2",
      referenceDate: "2026-08-05",
    },
  ],
} satisfies PublicDistributionHistory;

test("exibe pagamentos brutos, datas distintas e proveniência na ficha", async ({ page }) => {
  await page.route("**/api/pesquisa/ACAO3", (route) => route.fulfill({ json: {
    asset: { symbol: "ACAO3", name: "Companhia Teste", type: "stock" },
    quote: null,
    distributions: { ...history, events: [history.events[1], history.events[0]] },
  } }));
  await page.goto("/pesquisa/ACAO3");
  const payments = page.getByRole("region", { name: "Histórico de proventos" });

  await expect(payments.getByText("Arquivo de comunicados")).toBeVisible();
  await expect(payments.locator('time[datetime="2026-12-10"]')).toHaveText("10/12/2026");
  await expect(payments.getByRole("heading", { level: 3 })).toHaveText(["JCP", "Dividendo"]);

  const dividend = payments.getByRole("article", { name: "Dividendo" });
  await expect(dividend.getByText(/R\$\s0,47156696/)).toBeVisible();
  await expect(dividend.getByText("Comunicado 1", { exact: true })).toBeVisible();
  await expect(dividend.locator('time[datetime="2026-07-30"]')).toHaveText("30/07/2026");
  await expect(dividend.locator('time[datetime="2026-09-10"]')).toHaveText("10/09/2026");
  await expect(dividend.locator('time[datetime="2026-08-04"]')).toHaveText("04/08/2026");
  await expect(payments.getByRole("article", { name: "JCP" }).getByText(/R\$\s0,67407131/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("distingue cobertura parcial, ausência confirmada e dados indisponíveis", async ({ page }) => {
  await page.route("**/api/pesquisa/*", (route) => {
    const symbol = new URL(route.request().url()).pathname.split("/").at(-1);
    const assets = {
      ACAO3: { type: "stock", distributions: null },
      UNIT11: { type: "unit", distributions: { ...history, events: [] } },
      FUNX11: {
        type: "fii",
        distributions: {
          ...history,
          coverage: { ...history.coverage, status: "partial" },
          events: [
            { ...history.events[1], type: "amortization", grossAmountBrlPerUnit: 22.48 },
            { ...history.events[0], type: "income", grossAmountBrlPerUnit: 1.17 },
          ],
        },
      },
    } as const;
    const asset = assets[symbol as keyof typeof assets];
    return route.fulfill({ json: {
      asset: { symbol, name: "Ativo Teste", type: asset.type },
      quote: null,
      distributions: asset.distributions,
    } });
  });

  const payments = page.getByRole("region", { name: "Histórico de proventos" });
  await page.goto("/pesquisa/ACAO3");
  await expect(payments.getByText("Indisponível", { exact: true })).toBeVisible();

  await page.goto("/pesquisa/UNIT11");
  await expect(payments.getByText("Ausência de pagamentos confirmada no período.")).toBeVisible();
  await expect(payments.locator('time[datetime="2025-01-01"]')).toHaveText("01/01/2025");
  await expect(payments.locator('time[datetime="2026-12-09"]')).toHaveText("09/12/2026");

  await page.goto("/pesquisa/FUNX11");
  await expect(payments.getByText("Cobertura parcial")).toBeVisible();
  await expect(payments.getByRole("article", { name: "Rendimento" }).getByText(/R\$\s1,17/)).toBeVisible();
  await expect(payments.getByRole("article", { name: "Amortização" }).getByText(/R\$\s22,48/)).toBeVisible();
});
