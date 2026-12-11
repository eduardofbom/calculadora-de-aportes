import { expect, test } from "@playwright/test";

test("calculadora continua pública e carteira e agendamento exigem autenticação", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Calculadora de Aportes" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrar com Google" })).toHaveAttribute("href", "/auth/login");
  await page.goto("/carteira");
  await expect(page.getByRole("heading", { name: "Minha carteira" })).toHaveCount(0);
  const job = await request.get("/api/cron/portfolio");
  expect(job.status()).toBe(401);
  const logout = await request.post("/auth/logout", { headers: { origin: "https://untrusted.example" } });
  expect(logout.status()).toBe(403);
});

test("login controlado, cadastro da posição e navegação de volta à calculadora", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Entrar com Google" }).click();
  await expect(page.getByRole("heading", { name: "Minha carteira" })).toBeVisible();
  await page.getByRole("button", { name: "Novo lançamento", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Novo lançamento" });
  await form.getByRole("combobox", { name: /^Ticker/ }).selectOption("PETR4");
  await form.getByLabel("Data").fill(testInfo.project.name === "mobile" ? "2026-10-02" : "2026-10-01");
  await form.getByLabel("Quantidade", { exact: true }).fill("10");
  await form.getByLabel("Preço unitário (R$)").fill("20");
  await form.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(form.getByText(/Lançamento salvo/)).toBeVisible();
  await form.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("button", { name: "Ver PETR4" })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Totais parciais/)).toBeVisible();
  await page.getByRole("link", { name: "Calculadora", exact: true }).click();
  await expect(page.getByRole("link", { name: "Minha carteira" })).toBeVisible();
});
