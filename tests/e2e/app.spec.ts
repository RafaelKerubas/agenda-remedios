import { test, expect, type Page } from "@playwright/test";
async function startDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Experimentar demonstração" }).click();
}
test("cadastro, persistência, dose e correção no histórico", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Começar minha agenda" }).click();
  await page.getByLabel("Nome do medicamento").fill("Tratamento fictício");
  await page
    .getByLabel("Quantidade por uso")
    .fill("Uma unidade de demonstração");
  const start = new Date(Date.now() - 30 * 60000);
  await page
    .getByLabel("Primeiro horário previsto")
    .fill(
      new Date(+start - start.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16),
    );
  await page.getByRole("button", { name: "Revisar horários" }).click();
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(
    page.getByRole("heading", { name: "Tratamento fictício" }).first(),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Registrar dose tomada" })
    .first()
    .click();
  await page.getByRole("button", { name: "Confirmar registro" }).click();
  await page.getByRole("button", { name: "Histórico", exact: true }).click();
  await expect(page.getByText("Dose tomada", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Corrigir", exact: true }).click();
  await page.getByLabel("Estado do registro").selectOption("missed");
  await page.getByRole("button", { name: "Confirmar registro" }).click();
  await expect(page.getByText("Não tomada", { exact: true })).toBeVisible();
  await expect(page.getByText(/Corrigido em/)).toBeVisible();
});
test("demonstração isolada e ausência de sintomas", async ({ page }) => {
  await startDemo(page);
  await page
    .getByRole("button", { name: "Não houve Sintoma de exemplo" })
    .click();
  await page.getByRole("button", { name: "Confirmar registro" }).click();
  await expect(
    page.getByText("Ausência de sintoma registrada. Fora da rodada atual."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Histórico", exact: true }).click();
  await expect(
    page.getByText("Ausência de sintoma", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sair da demonstração" }).click();
  await expect(
    page.getByRole("button", { name: "Sair da demonstração" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Começar minha agenda" }),
  ).toBeVisible();
});
test("painel cabe na tela", async ({ page }) => {
  await startDemo(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("backup exportado restaura os registros após reabrir", async ({
  page,
}) => {
  await startDemo(page);
  await page
    .getByRole("button", { name: "Não houve Sintoma de exemplo" })
    .click();
  await page.getByRole("button", { name: "Confirmar registro" }).click();
  await page
    .getByRole("button", { name: "Dados e avisos", exact: true })
    .click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar backup JSON" }).click();
  const file = await downloading,
    path = await file.path();
  await page.getByRole("button", { name: "Sair da demonstração" }).click();
  await expect(
    page.getByRole("button", { name: "Sair da demonstração" }),
  ).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.getByRole("status")).toContainText("Backup importado.");
  await page.reload();
  await page.getByRole("button", { name: "Histórico", exact: true }).click();
  await expect(
    page.getByText("Ausência de sintoma", { exact: true }),
  ).toBeVisible();
});
