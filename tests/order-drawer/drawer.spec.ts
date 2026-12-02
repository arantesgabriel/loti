import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import sharp from "sharp";
import type { WarehouseData } from "@/components/orders/orders-screen";

let auth: Awaited<ReturnType<BrowserContext["storageState"]>>;
test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  const context = await browser.newContext();
  const response = await context.request.post(`${baseURL}/api/auth/sign-in/email`, { headers: { Origin: baseURL! }, data: { email: "pessoa-a@loti.test", password: "Loti-Orders-QA-Only-2026!" } });
  expect(response.ok()).toBe(true);
  auth = await context.storageState();
  await context.close();
});
test.beforeEach(async ({ context, page }) => {
  await context.addCookies(auth.cookies);
  await page.emulateMedia({ reducedMotion: "reduce" });
});

const drawer = (page: Page) => page.getByRole("dialog", { name: "Detalhe do pedido", exact: true });
async function open(page: Page, name = "JBL Flip 6") {
  await page.goto("/orders?search=Seis%20exemplos");
  const trigger = page.getByRole("button", { name: `Detalhes de ${name}`, exact: true });
  await trigger.click();
  await expect(drawer(page).locator(".orders-item-identity")).toContainText(name);
  await expect(drawer(page).getByText("Carregando ações…")).toHaveCount(0);
  return trigger;
}

for (const [width, height] of [[360, 800], [390, 844], [430, 932], [768, 1024], [1366, 768], [1920, 1080]]) {
  for (const theme of ["light", "dark"]) {
    test(`fixed regions, accessible content and focus ${width}x${height} ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(theme => localStorage.setItem("loti.theme", theme), theme);
      const trigger = await open(page);
      const surface = drawer(page), head = surface.locator(".surface-head"), footer = surface.locator(".surface-footer"), body = surface.locator(".surface-body");
      await expect(surface).toHaveClass(/surface-fixed-layout/);
      await expect(surface.locator("details")).toHaveCount(0);
      await expect(surface.getByRole("heading", { level: 3 })).toHaveText(["JBL Flip 6", "Quantidades e logística", "Custos do pedido", "Informações do pedido", "Fotos QC"]);
      await expect(footer.getByRole("button", { name: "Adicionar ao pacote", exact: true })).toBeVisible();
      const before = { head: await head.boundingBox(), footer: await footer.boundingBox() };
      await body.evaluate(element => { element.scrollTop = element.scrollHeight; });
      await expect(surface.getByText("Nenhuma foto disponível", { exact: true })).toBeInViewport();
      expect(await head.boundingBox()).toEqual(before.head);
      expect(await footer.boundingBox()).toEqual(before.footer);
      if (width === 390) await surface.screenshot({ path: `artifacts/qa/order-drawer/after-bottom-${width}-${theme}.png` });
      const geometry = await surface.evaluate(element => {
        const body = element.querySelector(".surface-body")!;
        return { outerScroll: element.scrollHeight <= element.clientHeight, horizontal: element.scrollWidth <= element.clientWidth, innerHorizontal: body.scrollWidth <= body.clientWidth, columns: getComputedStyle(element.querySelector(".orders-item-quantities")!).gridTemplateColumns.split(" ").length, pageOverflow: document.documentElement.scrollWidth > innerWidth, footerInsideBody: !!body.querySelector(".surface-footer") };
      });
      expect(geometry).toEqual({ outerScroll: true, horizontal: true, innerHorizontal: true, columns: 2, pageOverflow: false, footerInsideBody: false });
      await expect(footer).toBeInViewport();
      for (let index = 0; index < 15; index++) {
        await page.keyboard.press("Tab");
        expect(await surface.evaluate(element => element.contains(document.activeElement))).toBe(true);
      }
      await body.evaluate(element => { element.scrollTop = 0; });
      if ([390, 1366].includes(width)) await surface.screenshot({ path: `artifacts/qa/order-drawer/after-${width}-${theme}.png` });
      await page.keyboard.press("Escape");
      await expect(surface).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });
  }
}

test("logistics quantities, linked packages, unknown arrival and contextual actions", async ({ page }) => {
  for (const [name, available] of [["Anker USB-C Cable", 0], ["UGREEN Nexode 65W", 0], ["Baseus Blade Power Bank", 1], ["JBL Flip 6", 2], ["Fender 351 Premium Picks", 0], ["D’Addario EXL110", 1]] as const) {
    await open(page, name);
    const surface = drawer(page);
    await expect(surface.locator(".orders-item-quantities > div").filter({ has: page.getByText("Disponíveis para pacote", { exact: true }) }).locator("dd")).toHaveText(`${available} un.`);
    if (name === "Anker USB-C Cable") {
      await expect(surface.locator(".orders-item-quantities dd[data-missing=true]")).toHaveCount(0); // confirmed zero, distinct from pending_review
      await expect(surface.locator(".surface-footer").getByRole("button", { name: /Registrar chegada/ })).toBeVisible();
    }
    if (name === "JBL Flip 6") await expect(surface.locator(".orders-item-packages a")).toHaveCount(1);
    await page.keyboard.press("Escape");
  }
});

test("long optional values, pending arrival, large and zero financial values", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 600 });
  await page.route("**/api/warehouse?**", async route => {
    const response = await route.fetch();
    const body = await response.json();
    if (new URL(route.request().url()).searchParams.has("itemIds")) {
      const row = body.data.rows[0];
      if (row) {
        row.name = "Produto com nome muito longo ".repeat(5);
        row.source.variant = "Especificação extensa ".repeat(8);
        row.reviewState = "pending_review";
        row.accountId = body.data.accounts[0]?.id;
        if (body.data.accounts[0]) body.data.accounts[0].label = "conta-com-email-extremamente-longo-para-validar-quebra@exemplo.test";
        if (row.financial) { row.financial.total.finalCents = 123456789; row.financial.product.finalCents = 123456789; row.financial.china.finalCents = 0; row.financial.productFee.finalCents = 0; }
      }
    }
    await route.fulfill({ response, json: body });
  });
  await page.goto("/orders?search=Seis%20exemplos");
  await page.getByRole("button", { name: "Detalhes de JBL Flip 6", exact: true }).click();
  const surface = drawer(page);
  await expect(surface.locator(".orders-item-quantities dd[data-missing=true]")).toHaveText("Sem registro");
  await expect(surface.locator(".orders-item-total strong")).toContainText("1.234.567,89");
  await expect(surface.locator(".orders-item-costs dd").last()).toContainText("0,00");
  await expect(surface.locator(".surface-footer").getByRole("button", { name: /Registrar chegada/ })).toBeInViewport();
  expect(await surface.evaluate(element => element.scrollWidth <= element.clientWidth && [...element.querySelectorAll(".surface-body *")].every(child => child.scrollWidth <= child.clientWidth + 1))).toBe(true);
});

test("origin, edit, arrival and selection reuse their existing flows", async ({ page }) => {
  await open(page);
  const surface = drawer(page);
  await surface.getByRole("button", { name: "Compra de origem de JBL Flip 6", exact: true }).click();
  const origin = page.getByRole("dialog", { name: "Compra de origem", exact: true });
  await expect(origin.getByRole("link", { name: "Ver compra completa" })).toHaveAttribute("href", /item=.*returnTo=/);
  await page.keyboard.press("Escape");
  await expect(surface).toBeVisible();
  await expect(surface.getByRole("button", { name: "Compra de origem de JBL Flip 6", exact: true })).toBeFocused();
  // Pending financial inputs still use the original editor, without any write.
  await surface.locator(".surface-footer").getByRole("button", { name: "Editar item", exact: true }).click();
  await expect(page.locator(".orders-action-notice")).toBeVisible();
  await page.keyboard.press("Escape");
  await surface.getByRole("button", { name: "Corrigir chegada", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Corrigir chegada ao armazém", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await surface.locator(".surface-footer").getByRole("button", { name: "Adicionar ao pacote", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Preparar pacote", exact: true })).toBeVisible();
});

const json = (route: Route, data: unknown) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });
async function mockQc(page: Page, count: number, unavailable = false) {
  const photo = await sharp({ create: { width: 120, height: 120, channels: 3, background: "#d6e4ee" } }).webp().toBuffer();
  const target = (await (await page.request.get("/api/warehouse?search=JBL")).json()).data as WarehouseData;
  const row = target.rows[0], purchase = target.origins.find(origin => origin.trackingId === row.cost.trackingId)!;
  const itemId = `purchase:${row.cost.purchaseItemId}`;
  const images = Array.from({ length: count }, (_, index) => ({ id: `qc-drawer-${index}`, previewUrl: `/api/qc/images/qc-drawer-${index}/preview`, previewVersion: "qa", width: 120, height: 120, occurrence: "Fixture local" }));
  const previews = images.map(image => ({ ...image, imageId: image.id }));
  await page.route("**/api/warehouse?**", async route => {
    const response = await route.fetch(), body = await response.json();
    for (const item of body.data.rows) if (item.costItemId === row.costItemId) item.qcCount = count;
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/qc/images/qc-drawer-*/preview", route => unavailable ? route.fulfill({ status: 404 }) : route.fulfill({ contentType: "image/webp", body: photo }));
  await page.route("**/qa-drawer-original.webp", route => route.fulfill({ contentType: "image/webp", body: photo }));
  await page.route("**/api/qc/images/qc-drawer-*/source", route => json(route, { sourceUrl: `${new URL(page.url()).origin}/qa-drawer-original.webp` }));
  await page.route(`**/api/purchases/${purchase.purchaseId}/qc?**`, route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has("itemIds")) return json(route, { items: params.get("itemIds")!.split(",").map(id => ({ itemId: id, qcCount: id === itemId ? count : 0, primaryImageId: id === itemId ? images[0]?.id : null, presentationRevision: 1, canSetCover: false, coverPreview: id === itemId ? previews[0] : null, previews: id === itemId ? previews.slice(1) : [] })) });
    if (!params.has("itemId")) return json(route, { canManage: false, counts: [{ itemId, count }] });
    return json(route, { itemId, pageOffset: 0, totalCount: count, presentationRevision: 1, primaryImageId: images[0]?.id, canSetCover: false, images, nextOffset: null });
  });
  await page.route(`**/api/purchases/${purchase.purchaseId}/qc`, route => json(route, { canManage: false, counts: [{ itemId, count }] }));
}

for (const count of [1, 3, 8]) test(`compact QC gallery with ${count} photos and existing viewer`, async ({ page }) => {
  await page.setViewportSize(count === 3 ? { width: 1366, height: 768 } : { width: 390, height: 844 });
  await mockQc(page, count);
  await open(page);
  const surface = drawer(page);
  await expect(surface.locator(".qc-gallery-preview button[data-qc-image-id]")).toHaveCount(Math.min(count, 3));
  await expect(surface.getByRole("button", { name: "Ver fotos QC de JBL Flip 6", exact: true })).toHaveCount(0);
  await surface.locator(".surface-body").evaluate(element => { element.scrollTop = element.scrollHeight; });
  await surface.screenshot({ path: `artifacts/qa/order-drawer/after-qc-${count}.png` });
  const trigger = count > 3 ? surface.getByRole("button", { name: `Ver todas as ${count} fotos QC de JBL Flip 6` }) : surface.getByRole("button", { name: "Abrir foto QC 1 de JBL Flip 6", exact: true });
  await trigger.click();
  const viewer = page.getByRole("dialog", { name: "QC · JBL Flip 6", exact: true });
  await expect(viewer.getByText(`Foto 1 de ${count}`, { exact: true })).toBeVisible();
  if (count > 1) {
    await viewer.getByRole("button", { name: "Próxima foto", exact: true }).click();
    await expect(viewer.getByText(`Foto 2 de ${count}`, { exact: true })).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(surface).toBeVisible();
  await expect(trigger).toBeFocused();
});

test("QC unavailable previews remain local to the gallery", async ({ page }) => {
  await mockQc(page, 1, true);
  await open(page);
  await expect(drawer(page).locator(".qc-preview-placeholder")).toBeVisible();
  await expect(drawer(page).locator(".surface-footer").getByRole("button", { name: "Adicionar ao pacote", exact: true })).toBeVisible();
});

test("initial loading and retry preserve the drawer shell", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let fail = true;
  await page.route("**/api/warehouse?**", async route => {
    if (!new URL(route.request().url()).searchParams.has("itemIds")) return route.continue();
    await held;
    if (fail) return route.fulfill({ status: 503, json: { error: "Detalhe temporariamente indisponível" } });
    return route.continue();
  });
  await page.goto("/orders?search=Seis%20exemplos");
  await page.getByRole("button", { name: "Detalhes de JBL Flip 6", exact: true }).click();
  const surface = drawer(page);
  await expect(surface.getByRole("heading", { name: "Detalhe do pedido", exact: true })).toBeVisible();
  await expect(surface.locator(".orders-detail-skeleton")).toHaveAttribute("aria-busy", "true");
  await expect(surface.locator(".orders-item-quantities")).toHaveCount(0);
  release();
  await expect(surface.getByText("Não foi possível atualizar o item", { exact: true })).toBeVisible();
  fail = false;
  await surface.getByRole("button", { name: "Tentar novamente", exact: true }).click();
  await expect(surface.locator(".orders-item-identity")).toContainText("JBL Flip 6");
});

test("closed financial tracking hides protected edit and refund actions", async ({ page }) => {
  await page.route("**/api/packages/*?**", async route => {
    const response = await route.fetch(), body = await response.json();
    if (body.data?.tracking) body.data.tracking.status = "closed";
    await route.fulfill({ response, json: body });
  });
  await open(page);
  await expect(drawer(page).getByRole("button", { name: "Editar item", exact: true })).toHaveCount(0);
  await expect(drawer(page).getByRole("button", { name: "Registrar reembolso", exact: true })).toHaveCount(0);
  await expect(drawer(page).getByRole("button", { name: "Compra de origem de JBL Flip 6", exact: true })).toBeVisible();
});

test("failed background revalidation retains ready information and actions", async ({ page }) => {
  await page.clock.install();
  await open(page);
  let requests = 0;
  await page.route("**/api/warehouse?**", async route => {
    if (!new URL(route.request().url()).searchParams.has("itemIds")) return route.continue();
    requests++;
    return route.fulfill({ status: 503, json: { error: "Atualização indisponível" } });
  });
  await page.clock.fastForward(31000);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(() => requests).toBeGreaterThan(0);
  await expect(drawer(page).getByRole("alert")).toContainText("Os últimos dados disponíveis continuam visíveis");
  await expect(drawer(page).locator(".orders-item-identity")).toContainText("JBL Flip 6");
  await expect(drawer(page).locator(".orders-detail-skeleton")).toHaveCount(0);
  await expect(drawer(page).locator(".surface-footer").getByRole("button", { name: "Adicionar ao pacote", exact: true })).toBeVisible();
});

test("arrival pending state prevents duplicates, then recovers from an error", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let writes = 0;
  await page.route("**/api/warehouse", async route => {
    if (route.request().method() !== "POST") return route.continue();
    writes++;
    await held;
    return route.fulfill({ status: 400, json: { error: "Chegada não salva. Confira os dados." } });
  });
  await open(page, "Anker USB-C Cable");
  await drawer(page).getByRole("button", { name: "Registrar chegada de Anker USB-C Cable", exact: true }).click();
  const arrival = page.getByRole("dialog", { name: "Registrar chegada ao armazém", exact: true });
  await arrival.getByLabel("Quantidade que chegou agora").fill("1");
  const account = arrival.getByLabel("Conta HubBuy");
  const option = await account.locator("option:not([disabled])").first().getAttribute("value");
  await account.selectOption(option!);
  await arrival.getByRole("button", { name: "Confirmar chegada", exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(arrival.getByRole("button", { name: "Salvando…", exact: true })).toBeDisabled();
  await expect.poll(() => writes).toBe(1);
  await expect(page.locator(".orders-item-detail")).toHaveCount(1);
  release();
  await expect(arrival.getByText("Chegada não salva. Confira os dados.", { exact: true })).toBeVisible();
  await expect(arrival.getByLabel("Quantidade que chegou agora")).toHaveValue("1");
  await expect(arrival.getByRole("button", { name: "Confirmar chegada", exact: true })).toBeEnabled();
  await arrival.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(drawer(page)).toBeVisible();
});

test("drawer keeps Favorites motion and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  expect(await drawer(page).evaluate(element => getComputedStyle(element).animationName)).toBe("slide-in");
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  expect(await drawer(page).evaluate(element => Number.parseFloat(getComputedStyle(element).animationDuration))).toBeLessThanOrEqual(0.001);
});

test("successful arrival updates quantities without losing the item context", async ({ page }) => {
  await open(page, "Anker USB-C Cable");
  await drawer(page).getByRole("button", { name: "Registrar chegada de Anker USB-C Cable", exact: true }).click();
  const arrival = page.getByRole("dialog", { name: "Registrar chegada ao armazém", exact: true });
  await arrival.getByLabel("Quantidade que chegou agora").fill("1");
  const account = arrival.getByLabel("Conta HubBuy");
  await account.selectOption((await account.locator("option:not([disabled])").first().getAttribute("value"))!);
  await arrival.getByRole("button", { name: "Confirmar chegada", exact: true }).click();
  await expect(arrival).toHaveCount(0);
  await expect(drawer(page).locator(".orders-item-quantities > div").filter({ has: page.getByText("Recebidas", { exact: true }) }).locator("dd")).toHaveText("1 un.");
  await expect(drawer(page).locator(".surface-footer").getByRole("button", { name: "Adicionar ao pacote", exact: true })).toBeEnabled();
});
