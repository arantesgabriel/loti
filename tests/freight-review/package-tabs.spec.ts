import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { freightReviewPassword } from "../../scripts/freight-review-environment";

const fixturePath = process.env.PACKAGE_OVERVIEW_MATRIX;
const organizer = "organizer";
const amount = (minor: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(minor / 100);

async function confirm(page: Page, confirmation: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Conferir prévia", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Confira antes de confirmar" })).toBeVisible();
  await dialog.getByLabel(/Conferi os valores/).check();
  await dialog.getByRole("button", { name: confirmation, exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

let cookies: Awaited<ReturnType<BrowserContext["cookies"]>> = [];
test.beforeAll(async ({ playwright, baseURL }) => {
  test.skip(!fixturePath, "Requires an isolated overview matrix fixture.");
  const origin = new URL(baseURL!).origin;
  const client = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { origin } });
  try {
    const login = await client.post("/api/auth/sign-in/email", {
      data: { email: "organizer@reconciliation.loti.test", password: freightReviewPassword },
    });
    expect(login.status()).toBe(200);
    expect(new URL(login.url()).origin).toBe(origin);
    cookies = (await client.storageState()).cookies;
  } finally {
    await client.dispose();
  }
});
test.beforeEach(async ({ context }) => context.addCookies(cookies));

for (const [width, height] of [[1440, 900], [1280, 900], [390, 844], [360, 800]] as const) {
  test(`Lista, Produtos e Participantes em ${width}×${height}`, async ({ page, baseURL }, info) => {
    const fixture = JSON.parse(readFileSync(fixturePath!, "utf8"));
    expect(fixture.case).toBe("package-overview-matrix");
    await page.setViewportSize({ width, height });
    await page.goto("/packages?search=Cen%C3%A1rio+F3R2", { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: /^Cenário F3R2/ }).click();
    expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
    await expect(page.locator(".package-v22-cost")).toContainText(amount(18943));

    await page.getByRole("tab", { name: "Produtos", exact: true }).click();
    const products = page.getByRole("tabpanel", { name: "Produtos", exact: true });
    await expect(products).toContainText(amount(18943));
    const shared = products.getByRole("button", { name: /Item compartilhado/ });
    const single = products.getByRole("button", { name: /Item de A/ });
    await expect(shared).toContainText(amount(13100));
    await expect(shared).toContainText(amount(6550));
    await expect(single).toContainText(amount(5843));
    await shared.click();
    await expect(shared).toHaveAttribute("aria-expanded", "true");
    await page.screenshot({ path: info.outputPath("produtos-composicao.png"), fullPage: true, animations: "disabled" });
    if (width <= 680) await products.getByRole("button", { name: "Ver todos os encargos" }).click();
    await products.getByText(/Unidades reservadas ·/).click();
    await products.getByText(/Unidade 2 ·/).click();
    await expect(products.getByText("Processamento do pagamento").first()).toBeVisible();
    await expect(products.getByRole("button", { name: "Ver pedido original" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("produtos-expandidos.png"), fullPage: true, animations: "disabled" });

    await page.getByRole("tab", { name: "Participantes" }).click();
    const participants = page.getByRole("tabpanel", { name: "Participantes" });
    await expect(participants.locator(".package-v22-reading-header").first()).toContainText(amount(18943));
    await expect(participants.locator(".package-v22-reading-header").first()).toContainText(amount(5050));
    for (const [name, cents] of [[organizer, 6550], ["alice", 5843], ["bob", 6550]] as const) {
      await expect(participants.getByRole("button", { name: new RegExp(`^${name} Custo atribuído`, "i") })).toContainText(amount(cents));
    }
    await participants.getByRole("button", { name: /^alice Custo/ }).click();
    await expect(participants.getByRole("heading", { name: "alice", exact: true })).toBeFocused();
    await expect(participants.getByText(/Conversão registrada/)).toBeVisible();
    await expect(participants.getByRole("button", { name: "Registrar repasse recebido" })).toBeVisible();
    await participants.getByText("Composição do custo", { exact: false }).click();
    await expect(participants.locator(".package-v22-attributed-product").first()).toContainText(amount(5843));
    await expect(participants.getByText("Pagamento pendente", { exact: true }).last()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("extrato-expandido.png"), fullPage: true, animations: "disabled" });

    const record = participants.getByRole("button", { name: "Registrar repasse recebido" });
    await record.click();
    const dialog = page.getByRole("dialog", { name: "Registrar repasse" });
    await expect(dialog.getByRole("button", { name: "Conferir prévia" })).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(record).toBeFocused();

    const back = participants.getByRole("button", { name: "Voltar aos participantes" });
    if (width <= 800) {
      await back.click();
      await expect(participants.getByRole("button", { name: /^alice Custo/ })).toBeFocused();
    } else {
      await expect(back).toBeHidden();
      await expect(participants.getByRole("button", { name: /^alice Custo/ })).toHaveAttribute("aria-current", "true");
    }
    await participants.getByRole("button", { name: /^organizer Custo/ }).click();
    await expect(participants.getByText(/Financiamento histórico/)).toContainText(amount(7575));
    await page.getByRole("navigation", { name: "Localização" }).getByRole("link", { name: "Pacotes" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Cenário F3R2");
  });
}

test("Baixa e reversão atualizam o extrato, preservando custo e financiamento", async ({ page }, info) => {
  const fixture = JSON.parse(readFileSync(fixturePath!, "utf8"));
  await page.goto(`/packages/detail/${fixture.cases.F3R2}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "Participantes" }).click();
  const participants = page.getByRole("tabpanel", { name: "Participantes" });
  await expect(participants.locator(".package-v22-reading-header").first()).toContainText(amount(5050));
  await participants.getByRole("button", { name: /^alice Custo/ }).click();
  const reversedReceipts = participants.getByText(/Registro anulado/);
  const previousReversals = await reversedReceipts.count();
  await participants.getByRole("button", { name: "Registrar repasse recebido" }).click();
  let dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Registrar repasse" })).toBeVisible();
  await expect(dialog.getByText("Saldo previsto após o registro")).toBeVisible();
  await dialog.getByText("Ajustar valor e alocação", { exact: true }).click();
  await expect(dialog.getByLabel("BRL efetivamente transferidos")).toHaveValue("25,25");
  await dialog.getByRole("button", { name: "Usar valor em aberto" }).click();
  await dialog.getByText("Ajustar valor e alocação", { exact: true }).click();
  await dialog.getByLabel("Motivo / descrição").fill("Baixa integral fictícia para o aceite.");
  await page.screenshot({ path: info.outputPath("registrar-repasse.png"), animations: "disabled" });
  await confirm(page, "Confirmar registro");
  await expect(participants.locator(".package-v22-statement-metrics").getByText("Repasse quitado", { exact: true })).toBeVisible();
  await expect(participants.locator(".package-v22-statement-metrics")).toContainText(amount(5843));
  await page.screenshot({ path: info.outputPath("extrato-apos-baixa.png"), fullPage: true, animations: "disabled" });

  await page.getByRole("tab", { name: "Visão geral" }).click();
  await expect(page.locator(".package-v22-pending").getByRole("button", { name: /Repasses do frete/ })).toContainText(amount(2525));
  await expect(page.locator(".package-v22-pending").getByRole("button", { name: /Receita Federal.*Conferir pagamento/ })).toBeVisible();
  await expect(page.locator(".package-v22-funding")).toContainText(amount(7575));
  await expect(page.locator(".package-v22-cost")).toContainText(amount(18943));

  await page.getByRole("tab", { name: "Participantes" }).click();
  await participants.getByRole("button", { name: "Anular registro", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Motivo / descrição").fill("Reversão fictícia para o aceite.");
  await confirm(page, "Anular registro");
  await expect(reversedReceipts).toHaveCount(previousReversals + 1);
  await participants.getByRole("button", { name: /^organizer Custo/ }).click();
  await expect(participants.locator(".package-v22-statement-metrics")).toContainText(amount(5050));
});

test("Produtos distingue leitura indisponível de valor parcial", async ({ page }) => {
  const fixture = JSON.parse(readFileSync(fixturePath!, "utf8"));
  await page.route("**/finance?view=reconciliation&workspaceId=*", route =>
    route.fulfill({ status: 503, json: { error: "Composição temporariamente indisponível." } }), { times: 1 });
  await page.goto(`/packages/detail/${fixture.cases.F1R1}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "Produtos", exact: true }).click();
  const products = page.getByRole("tabpanel", { name: "Produtos", exact: true });
  await expect(products.getByRole("alert")).toContainText("Composição temporariamente indisponível.");
  await products.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(products.getByText("Custo parcial", { exact: true })).toBeVisible();
  await products.getByRole("button", { name: /Item de A/ }).click();
  await expect(products.getByText("Valor não informado", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(products.getByText("Distribuição dos custos conhecidos")).toBeVisible();
  await page.getByRole("tab", { name: "Participantes" }).click();
  const participants = page.getByRole("tabpanel", { name: "Participantes" });
  await participants.getByRole("button", { name: /^alice Custo atribuído parcial/ }).click();
  await expect(participants.locator(".package-v22-statement-metrics")).toContainText("Sem repasse emitido");
  await expect(participants.getByText("Nenhuma obrigação no acerto vigente.")).toHaveCount(0);
});
