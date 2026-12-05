import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { BrowserContext } from "@playwright/test";
import { freightReviewPassword } from "../../scripts/freight-review-environment";

const path = process.env.PACKAGE_OVERVIEW_MATRIX;
const scenarios = ["F1", "F2", "F3", "F4"].flatMap(freight => ["R1", "R2", "R3", "R4"].map(customs => freight + customs))
  .concat(["F5", "A0", "A1", "A2", "E1", "E2"]);
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const freightCents: Record<string, number> = { F2: 7575, F3: 7575, F5: 7500 };

let cookies: Awaited<ReturnType<BrowserContext["cookies"]>> = [];
test.beforeAll(async ({ playwright, baseURL, storageState }) => {
  test.skip(!path, "Requires an isolated overview matrix fixture.");
  const origin = new URL(baseURL!).origin;
  const client = await playwright.request.newContext({ baseURL: origin, storageState, extraHTTPHeaders: { origin } });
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

for (const code of scenarios) test(`Geral · ${code} · desktop e mobile`, async ({ page }, info) => {
  const fixture = JSON.parse(readFileSync(path!, "utf-8"));
  expect(fixture.case).toBe("package-overview-matrix");
  if (code === "F3R2" || code === "A1") {
    const response = await page.request.get(`/api/logistics/packages/${fixture.cases[code]}/finance?workspaceId=${fixture.workspaceId}&view=reconciliation`);
    expect(response.status()).toBe(200);
    const { data } = await response.json() as { data: Awaited<ReturnType<typeof import("../../src/lib/domain/logistics-package-reconciliation").readPackageReconciliation>> };
    expect(data.knownCents).toBe(18943);
    expect(data.items.reduce((total, item) => total + item.knownCents, 0)).toBe(18943);
    expect(Object.fromEntries(data.people.map(person => [person.personId, person.knownCents]))).toEqual({
      [fixture.organizerId]: 6550, [fixture.aliceId]: 5843, [fixture.bobId]: 6550,
    });
    expect(data.freightFunding?.historicalCents).toBe(7575);
    expect(data.people.find(person => person.personId === fixture.organizerId)?.currentFreightClaims
      .reduce((sum, claim) => sum + claim.outstandingMinor, 0)).toBe(code === "A1" ? 2525 : 5050);
    expect(data.components.find(component => component.key === "customs")?.paymentState).toBe("pending");
  }
  const evidence: { code: string; width: number; height: number; expectedCents: number; expectedClosing: string; observed: string; screenshot: string }[] = [];
  const freight = code.startsWith("F") ? code.slice(0, 2) : "F3";
  const customs = /^F[1-4]R/.test(code) ? code.slice(2) : code.startsWith("E") ? "R3" : "R2";
  const cost = 6868 + (freightCents[freight] ?? 0) + (["R2", "R3"].includes(customs) ? 4500 : 0);
  const complete = !["F1", "F5"].includes(freight) && customs !== "R1";
  const close = code === "E2" ? "Encerrado" : code === "E1" ? "Pronto para encerrar" : "Existem pendências";
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    await test.step(`${code} · ${width}×${height}`, async () => {
      await page.setViewportSize({ width, height });
      await page.goto(`/packages/detail/${fixture.cases[code]}`);
      await expect(page.getByRole("heading", { name: `Cenário ${code}` })).toBeVisible();
      const total = page.locator(".package-v22-cost");
      await expect(total).toContainText(brl.format(cost / 100));
      await expect(total).toContainText(complete ? "Custo total" : "Custo parcial");
      const pending = page.locator(".package-v22-pending");
      const logistics = page.locator(".package-v22-logistics");
      await expect(logistics.locator("[aria-current=step]")).toHaveText("Preparando");
      if (freight === "F1") await expect(pending).toContainText("Orçamento ainda não informado");
      if (freight === "F2") await expect(pending.getByRole("button", { name: /Frete internacional.*Conferir pagamento/ })).toBeVisible();
      if (freight === "F4") await expect(pending.getByRole("button", { name: /Frete sem cobrança.*Ver registro/ })).toBeVisible();
      if (freight === "F5") await expect(pending.getByRole("button", { name: /Frete internacional.*Informar taxa/ })).toBeVisible();
      if (customs === "R1") await expect(pending.getByRole("button", { name: /Receita Federal.*Informar valor/ })).toBeVisible();
      if (customs === "R2") await expect(pending.getByRole("button", { name: /Receita Federal.*Conferir pagamento/ })).toBeVisible();
      if (customs === "R3") await expect(pending).toContainText("Pagamento registrado");
      if (customs === "R4") await expect(pending.getByText("Sem cobrança", { exact: true })).toBeVisible();
      if (freight === "F3") {
        await expect(page.locator(".package-v22-funding")).toContainText(brl.format(75.75));
        const repayments = pending.getByRole("button", { name: /Repasses do frete/ });
        await expect(repayments).toContainText(code === "A0" ? "Sem acerto vigente"
          : ["A2", "E1", "E2"].includes(code) ? "Saldo quitado" : brl.format(code === "A1" ? 25.25 : 50.50));
      }
      const closing = page.getByRole("button", { name: /Encerramento financeiro/ });
      await expect(closing).toContainText(close);
      if (code === "F3R3") {
        await closing.click();
        await expect(page.getByRole("dialog").getByText("Quite os repasses do frete.")).toBeVisible();
        await page.keyboard.press("Escape");
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.evaluate(() => window.scrollTo(0, 0));
      const screenshot = `${code}-${width}x${height}.png`;
      await page.screenshot({ path: info.outputPath(screenshot), fullPage: true, animations: "disabled" });
      evidence.push({ code, width, height, expectedCents: cost, expectedClosing: close, observed: "passou", screenshot });
    });
  }
  writeFileSync(info.outputPath("matriz.json"), JSON.stringify(evidence, null, 2));
});

for (const [width, height] of [[390, 844], [360, 800]] as const) {
  test(`Filtro mobile preserva o contexto e a posição em ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto("/packages?search=Cenário");
    const filters = page.getByRole("button", { name: /^Filtros/ });
    const sort = page.getByRole("button", { name: /^Ordenar pacotes/ });
    await expect(filters).toBeVisible();
    await expect(sort).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Filtros rápidos de pacotes" })).toBeHidden();
    await filters.click();
    const sheet = page.getByRole("dialog", { name: "Filtros" });
    await expect(sheet.getByRole("radio", { name: /Todos/ })).toBeChecked();
    await expect(sheet.getByRole("radio", { name: /Em montagem/ })).toBeVisible();
    await expect(sheet.getByRole("switch", { name: /Com pendências/ })).toBeVisible();
    await sheet.getByRole("radio", { name: /Recebidos/ }).check();
    await page.screenshot({ path: info.outputPath("filtros.png"), animations: "disabled" });
    await sheet.getByRole("button", { name: "Aplicar filtros" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Cenário");
    await expect(page.getByRole("heading", { name: "Nenhum pacote encontrado" })).toBeVisible();
    await page.getByRole("searchbox").clear();
    await expect(page.getByRole("heading", { name: "Nenhum pacote recebido" })).toBeVisible();
    await page.screenshot({ path: info.outputPath("recebidos-vazio.png"), animations: "disabled" });
    await filters.click();
    await sheet.getByRole("button", { name: "Limpar", exact: true }).click();
    await sheet.getByRole("radio", { name: /Em montagem/ }).check();
    await sheet.getByRole("switch", { name: /Com pendências/ }).check();
    await sheet.getByRole("button", { name: "Aplicar filtros" }).click();
    await page.getByRole("searchbox").fill("Cenário");
    await sort.click();
    await page.getByRole("radio", { name: "Mais antigos" }).click();
    await expect(page).toHaveURL(/filter=preparing&pendingOnly=true&search=Cen%C3%A1rio&sort=oldest/);
    await expect(page.locator(".orders-package-table-wrap")).toHaveAttribute("aria-busy", "false");
    const card = page.getByRole("link", { name: /^Cenário/, exact: false }).last();
    await card.evaluate(link => link.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const originalY = await page.evaluate(() => window.scrollY);
    await card.click();
    await page.getByRole("navigation", { name: "Localização" }).getByRole("link", { name: "Pacotes" }).click();
    await expect(page).toHaveURL(/filter=preparing&pendingOnly=true&search=Cen%C3%A1rio&sort=oldest/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(originalY);
  });
}
