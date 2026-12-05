import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("personal warehouse arrival, explicit package assembly, and manual freight cost", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await login(page);
  const workspaceSelector = page.locator(".sidebar").getByRole("button", { name: /Espaço atual:/ });
  await workspaceSelector.click();
  await page.getByRole("menuitemradio", { name: /Espaço pessoal/ }).click();
  await expect(workspaceSelector).toHaveAccessibleName(/Espaço atual: Espaço pessoal/, { timeout: 30_000 });
  const contextResponse = await page.request.get("/api/app");
  expect(contextResponse.ok()).toBeTruthy();
  const context = await contextResponse.json();
  expect(context.workspaceKind).toBe("personal");
  const workspaceId = context.workspaceId as string;
  const origin = test.info().project.use.baseURL ?? "http://localhost:3100";
  const itemName = "Produto pessoal Frente 4 QA";
  const packageName = "Envio pessoal Frente 4 QA";

  const accountResponse = await page.request.post("/api/hubbuy/accounts", {
    headers: { Origin: origin },
    data: {
      operation: "createAccount",
      workspaceId,
      idempotencyKey: "frente-4-personal-account",
      label: "Conta pessoal Frente 4 QA",
      confirmZeroBalance: true,
    },
  });
  expect(accountResponse.ok()).toBeTruthy();
  const accountId = (await accountResponse.json()).data.accountId as string;

  const purchaseResponse = await page.request.post("/api/app", {
    headers: { Origin: origin, "X-Loti-Workflow": "orders-v2" },
    data: { operation: "purchase.save", workspaceId, input: { name: "Compra pessoal Frente 4 QA", hubbuyAccount: null } },
  });
  expect(purchaseResponse.ok()).toBeTruthy();
  const purchaseResult = await purchaseResponse.json();
  const purchaseId = purchaseResult.result.id as string;
  const itemResponse = await page.request.post("/api/app", {
    headers: { Origin: origin, "X-Loti-Workflow": "orders-v2" },
    data: {
      operation: "item.save",
      workspaceId,
      input: { name: itemName, url: "https://example.test/frente-4-personal", personId: context.currentUser.id, quantity: 1, unitPriceCents: 10_000 },
    },
  });
  expect(itemResponse.ok()).toBeTruthy();
  const finalizeResponse = await page.request.post("/api/app", {
    headers: { Origin: origin, "X-Loti-Workflow": "orders-v2" },
    data: { operation: "purchase.finalize", id: purchaseId, workspaceId, input: true },
  });
  expect(finalizeResponse.ok()).toBeTruthy();

  const packagesBeforeArrival = await page.request.get(`/api/logistics/packages?workspaceId=${encodeURIComponent(workspaceId)}`);
  expect(packagesBeforeArrival.ok()).toBeTruthy();
  expect((await packagesBeforeArrival.json()).data.rows).toHaveLength(0);

  const costListResponse = await page.request.get(`/api/packages?workspaceId=${encodeURIComponent(workspaceId)}`);
  expect(costListResponse.ok()).toBeTruthy();
  const costRows = (await costListResponse.json()).data as { tracking: { id: string }; purchase: { id: string } }[];
  const costTracking = costRows.find(row => row.purchase.id === purchaseId)?.tracking;
  expect(costTracking).toBeTruthy();
  const costUrl = `/api/packages/${encodeURIComponent(costTracking!.id)}`;
  const costDetailResponse = await page.request.get(`${costUrl}?workspaceId=${encodeURIComponent(workspaceId)}`);
  expect(costDetailResponse.ok()).toBeTruthy();
  let costDetail = (await costDetailResponse.json()).data;
  async function costMutation(operation: string, chargeId: string | undefined, input: Record<string, unknown>) {
    const response = await page.request.post(costUrl, {
      headers: { Origin: origin, "X-Loti-Workflow": "orders-v2" },
      data: { workspaceId, operation, ...(chargeId ? { chargeId } : {}), input: { expectedRevision: costDetail.tracking.revision, ...input } },
    });
    expect(response.ok(), `${operation}: ${await response.text()}`).toBeTruthy();
    costDetail = (await response.json()).data;
  }
  const costItem = costDetail.items[0];
  await costMutation("item.save", undefined, {
    itemId: costItem.id,
    effectivePriceState: "known",
    effectivePriceUnitCents: costItem.effectivePriceUnitCents,
    chinaFreightState: "no_charge",
    chinaFreightUnitCents: null,
  });
  const productsChargeId = costDetail.productsCharge.id as string;
  await costMutation("charge.save", productsChargeId, { chargeType: "products", paymentMethod: "pix" });
  await costMutation("charge.paid", productsChargeId, {});

  await page.goto("/orders");
  await expect(page.getByRole("heading", { name: "Pedidos", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: `Detalhes de ${itemName}` })).toBeVisible({ timeout: 30_000 });
  const listGets: string[] = [];
  page.on("request", request => {
    if (request.method() !== "GET") return;
    const url = new URL(request.url());
    if (url.pathname === "/api/logistics/packages" || (url.pathname === "/api/warehouse" && !url.searchParams.has("itemIds"))) listGets.push(url.pathname);
  });
  const sidebar = page.locator(".sidebar");
  await sidebar.getByRole("link", { name: "Pacotes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pacotes", exact: true })).toBeVisible();
  await expect.poll(() => listGets.filter(path => path === "/api/logistics/packages").length).toBe(1);
  await expect(page.getByText("Carregando pacotes…")).toHaveCount(0);
  await sidebar.getByRole("link", { name: "Pedidos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Detalhes de " + itemName })).toBeVisible();
  expect(listGets).toEqual(["/api/logistics/packages"]);
  await page.getByRole("button", { name: `Detalhes de ${itemName}` }).click();
  await page.getByRole("button", { name: `Registrar chegada de ${itemName}` }).click();
  const arrival = page.getByRole("dialog");
  await arrival.getByLabel("Quantidade que chegou agora").fill("1");
  await arrival.getByLabel("Conta HubBuy").selectOption(accountId);
  await arrival.getByLabel("Observação (opcional)").fill("Chegada pessoal conferida para montagem.");
  await arrival.getByRole("button", { name: "Confirmar chegada", exact: true }).click();
  await page.getByRole("dialog", { name: "Detalhe do pedido", exact: true }).getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(page.getByRole("button", { name: `Adicionar ${itemName} à seleção`, exact: true })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: `Adicionar ${itemName} à seleção`, exact: true }).click();
  await page.locator(".orders-workspace-toolbar").getByRole("button", { name: "Preparar pacote", exact: true }).click();
  const panel = page.locator(".orders-desktop-panel");
  await expect(panel.getByRole("heading", { name: "Preparar pacote", exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Montar pacote", exact: true }).first().click();
  const review = page.getByRole("dialog").locator(".orders-review-form");
  await expect(review).toBeVisible();
  await review.getByLabel("Nome para novo pacote").fill(packageName);
  await review.getByLabel("Motivo").fill("Reserva pessoal de uma unidade recebida.");
  await review.getByRole("button", { name: "Montar pacote", exact: true }).click();
  const success = page.locator(".orders-assembly-success");
  await expect(success).toContainText("Pacote montado.");
  const warehouseRequest = (url: URL) => url.pathname === "/api/warehouse" && url.searchParams.has("packageId");
  let releaseWarehouse!: () => void;
  const warehouseGate = new Promise<void>(resolve => { releaseWarehouse = resolve; });
  await page.route(warehouseRequest, async route => {
    await warehouseGate;
    await route.continue();
  }, { times: 1 });
  const warehouseStarted = page.waitForRequest(request => warehouseRequest(new URL(request.url())));
  const productsTrigger = page.getByRole("button", { name: "Ver produtos do pacote (1)", exact: true });
  const products = page.getByRole("dialog", { name: "Produtos do pacote" });
  try {
    await success.getByRole("link", { name: "Abrir pacote", exact: true }).click();
    await warehouseStarted;
    await expect(page.getByRole("heading", { name: packageName, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Custo parcial", exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Produtos" }).click();
    await productsTrigger.click();
    await expect(products.getByText("Carregando dados do armazém…")).toBeVisible();
  } finally {
    releaseWarehouse();
  }
  await expect(products.getByRole("button", { name: new RegExp(itemName) })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(products).toHaveCount(0);
  await expect(productsTrigger).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".mobile-island a")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("tab", { name: "Visão geral" }).click();
  await page.getByRole("button", { name: /Frete internacional.*Orçamento ainda não informado/ }).click();
  const freight = page.getByRole("dialog");
  await freight.getByLabel("Situação").selectOption("known");
  await freight.getByLabel("Valor conhecido em reais").fill("25,00");
  await freight.getByLabel("Motivo do registro").fill("Frete informado manualmente no espaço pessoal.");
  await freight.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.locator("#package-distribution-components")).toContainText("25,00");
  for (const [width, height] of [[1440, 900], [1280, 900], [390, 844], [360, 800]] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole("heading", { name: "Custo parcial" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const logistics = page.getByRole("heading", { name: "Logística", exact: true });
    const funding = page.getByRole("heading", { name: "Financiamento do frete" });
    await expect(funding).toBeVisible();
    if (width > 700) {
      const cards = await Promise.all([logistics.locator("..").boundingBox(), funding.locator("..").boundingBox()]);
      expect(Math.abs(cards[0]!.y - cards[1]!.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(cards[0]!.height - cards[1]!.height)).toBeLessThanOrEqual(1);
    } else {
      const distribution = page.getByRole("button", { name: "Ver composição" });
      await distribution.click();
      await expect(page.locator("#package-distribution-components li")).toHaveCount(6);
      await page.getByRole("button", { name: "Ocultar composição" }).click();
    }
    await expect(page.getByRole("button", { name: /Encerramento financeiro/ })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`overview-${width}x${height}.png`), fullPage: true, animations: "disabled" });
  }
  await page.getByRole("button", { name: /Frete internacional.*Taxa ainda não informada/ }).click();
  await freight.getByLabel("Situação").selectOption("no_charge");
  await freight.getByLabel("Motivo do registro").fill("Isenção de frete conferida no teste.");
  await freight.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pendências financeiras" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Frete sem cobrança.*Ver registro/ })).toBeVisible();
  await page.getByRole("button", { name: /Receita Federal.*Informar valor/ }).click();
  await freight.getByLabel("Situação").selectOption("no_charge");
  await freight.getByLabel("Motivo do registro").fill("Isenção de Receita conferida no teste.");
  await freight.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pagamentos e repasses" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("frete-sem-cobranca-360x800.png"), fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: /Frete sem cobrança.*Ver registro/ }).click();
  await expect(page.getByRole("dialog", { name: "Histórico e recibos" })).toBeVisible();
});
