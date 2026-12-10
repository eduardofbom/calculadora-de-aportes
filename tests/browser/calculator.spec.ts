import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { STORAGE_KEY } from "../../lib/calculator";
import type { Position } from "../../lib/calculator";

const quoteTime = "2026-12-10T14:00:00.000Z";

test("edita aporte, consulta sob demanda, mantém cotações após falha e restaura o estado", async ({ page }) => {
  let updates = 0;
  await page.route("**/api/market*", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      const params = new URL(request.url()).searchParams;
      const type = params.get("type");
      let assets: object[] = [];
      if (type === "stock" && params.get("q") === "PE") {
        assets = [{ symbol: "PETR4", name: "Petrobras", type: "stock" }];
      } else if (type === "fii" && params.get("q") === "MX") {
        assets = [{ symbol: "MXRF11", name: "Maxi Renda", type: "fii" }];
      }
      await route.fulfill({ json: { assets } });
    } else {
      updates += 1;
      if (updates === 1) {
        await route.fulfill({ json: { quotes: {
          PETR4: { cents: 10000, time: quoteTime }, MXRF11: { cents: 5000, time: null },
        }, failed: [] } });
      } else if (updates === 3) {
        await route.fulfill({ json: {
          quotes: { MXRF11: { cents: 6000, time: null } }, failed: ["PETR4"],
        } });
      } else {
        await route.fulfill({ status: 502, json: { message: "Falha" } });
      }
    }
  });

  await page.goto("/");
  await expect(page.getByText("Adicione seu primeiro ativo")).toBeVisible();
  const contribution = page.getByLabel("Valor do aporte");
  const search = page.getByRole("combobox", { name: "Buscar ativo" });
  const type = page.getByLabel("Tipo de ativo");
  const summary = page.locator(".summary");
  await contribution.fill("500,00");
  await search.fill("PE");
  await expect(page.getByRole("option", { name: /PETR4/ })).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");

  await search.fill("PE");
  await expect(page.getByRole("option", { name: /PETR4/ })).toHaveAttribute("aria-disabled", "true");
  await type.selectOption("fii");
  await expect(page.getByRole("option", { name: /PETR4/ })).toHaveCount(0);
  await search.fill("MX");
  await page.getByRole("option", { name: /MXRF11/ }).click();

  const stockQuantity = page.getByRole("spinbutton", { name: "Quantidade de PETR4" });
  await expect(stockQuantity).toHaveValue("0");
  await stockQuantity.fill("100");
  await expect(page.getByRole("button", { name: "Aumentar quantidade de PETR4" })).toBeDisabled();
  await stockQuantity.fill("101");
  await expect(stockQuantity).toHaveValue("100");
  await stockQuantity.fill("2");
  await page.getByRole("spinbutton", { name: "Quantidade de MXRF11" }).fill("3");
  await expect(summary.getByText(/Valores parciais/)).toBeVisible();
  expect(updates).toBe(0);

  const refresh = page.getByRole("button", { name: "Atualizar cotações" });
  await refresh.click();
  await expect(summary.getByText("R$ 350,00")).toBeVisible();
  await expect(summary.getByText("R$ 150,00")).toBeVisible();
  await expect(page.locator("time")).toHaveAttribute("datetime", quoteTime);
  await page.getByRole("button", { name: "Aumentar quantidade de PETR4" }).click({ clickCount: 2 });
  await expect(summary.getByText("−R$ 50,00")).toBeVisible();
  await expect(summary.getByText("Você ultrapassou o aporte.")).toBeVisible();
  expect(updates).toBe(1);

  await contribution.fill("-10");
  await expect(page.getByText(/Digite um valor/)).toBeVisible();
  await expect(summary.getByText("—", { exact: true })).toBeVisible();
  await contribution.fill("500,00");
  await refresh.click();
  await expect(page.getByText("Pode estar desatualizada")).toHaveCount(2);
  await expect(summary.getByText("−R$ 50,00")).toBeVisible();
  await page.reload();
  await expect(contribution).toHaveValue("500,00");
  await expect(stockQuantity).toHaveValue("4");
  await expect(page.locator("time")).toHaveAttribute("datetime", quoteTime);
  await refresh.click();
  await expect(page.getByText(/Algumas cotações não foram atualizadas/)).toBeVisible();
  await expect(page.getByText("Pode estar desatualizada")).toHaveCount(1);
  await expect(summary.getByText("−R$ 80,00")).toBeVisible();
  await page.getByRole("button", { name: "Remover PETR4" }).click();
  await expect(summary.getByText("R$ 320,00")).toBeVisible();
  await page.getByRole("button", { name: "Reiniciar" }).click();
  await page.reload();
  await expect(contribution).toHaveValue("");
  await expect(page.getByText("Adicione seu primeiro ativo")).toBeVisible();
});

test("exporta PNG de uma lista que ultrapassa a área visível", async ({ page }) => {
  const positions: Position[] = Array.from({ length: 24 }, (_, index) => ({
    symbol: `ATIV${index}`, name: `Ativo ${index}`, type: "stock", quantity: 10,
    quote: index === 23 ? null : { cents: 10000, time: quoteTime }, stale: false,
  }));
  await page.addInitScript(({ key, entries }) => {
    localStorage.setItem(key, JSON.stringify({ version: 1, contribution: "500", positions: entries }));
  }, { key: STORAGE_KEY, entries: positions });
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Ativos selecionados" }).getByRole("listitem")).toHaveCount(24);
  await expect(page.getByText(/Valores parciais/)).toBeVisible();
  await expect(page.getByText("Você ultrapassou o aporte.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PNG" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("calculadora-de-aportes.png");
  const path = await download.path();
  expect(path).toBeTruthy();
  const image = await readFile(path!);
  expect(image.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(image.readUInt32BE(20)).toBeGreaterThan(1900);
});
