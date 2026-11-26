import { test, expect } from "@playwright/test";

test("favorite cards keep price, metadata and footer aligned across content variations", async ({ page }) => {
  const auth = await page.request.post("/api/auth/sign-in/email", { headers: { Origin: "http://localhost:3100" }, data: { email: "gabriel@loti.test", password: "Loti-Dev-Only-2026!" } });
  expect(auth.ok()).toBe(true);
  await page.goto("/favorites");
  const workspaceId = (await (await page.request.get("/api/app")).json()).workspaceId as string;
  const longName = "Alinhamento QA · Tênis para caminhada com acabamento especial e descrição muito longa para testar a leitura da grade de favoritos";
  const favorites = [
    { name: "Alinhamento QA · Tênis", variant: null, priceCents: 9500, platform: "hubbuy" },
    { name: "Alinhamento QA · Camiseta Uniqlo", variant: "Branco · Tamanho L", priceCents: null, platform: "weidian" },
    { name: longName, variant: null, priceCents: 0, platform: "taobao" },
    { name: "Alinhamento QA · SSD NVMe", variant: "Modelo com uma variação muito longa que deve continuar em uma única linha", priceCents: 99999999, platform: "other" },
    { name: longName, variant: "42", priceCents: null, platform: "shopee" },
    { name: "Alinhamento QA · Mouse", variant: null, priceCents: 12000, platform: "1688" },
  ];
  const headers = { Origin: "http://localhost:3100" };
  for (const [index, fields] of favorites.entries()) {
    const response = await page.request.post("/api/app", { headers, data: { operation: "favorite.save", workspaceId, input: { ...fields, url: `https://weidian.com/item.html?itemID=layout-${index}` } } });
    expect(response.ok()).toBe(true);
  }
  await page.reload();
  await page.getByLabel("Buscar favoritos").fill("Alinhamento QA");
  const cards = page.getByTestId("favorite");
  await expect(cards).toHaveCount(6);
  await expect(cards.filter({ has: page.getByRole("button", { name: "Alinhamento QA · Camiseta Uniqlo", exact: true }) }).locator(".favorite-price")).toHaveText("Preço não informado");
  await expect(cards.filter({ hasText: "R$ 0,00" }).locator(".favorite-price")).toHaveText("R$ 0,00");
  await expect(cards.first().getByRole("link", { name: "Abrir produto" })).toHaveAttribute("target", "_blank");
  await expect(cards.first().getByRole("link", { name: "Abrir produto" })).toHaveAttribute("title", "Abrir produto");
  await expect(cards.first().getByRole("button", { name: /^Editar / })).toBeVisible();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(value => {
      localStorage.setItem("loti.theme", value);
      window.dispatchEvent(new StorageEvent("storage", { key: "loti.theme", newValue: value }));
    }, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const [width, height] of [[360, 800], [390, 844], [430, 932], [768, 1024], [1366, 768], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      const geometry = await cards.evaluateAll(elements => elements.map(card => {
        const bounds = card.getBoundingClientRect();
        const rect = (selector: string) => card.querySelector(selector)!.getBoundingClientRect();
        const heading = rect(".favorite-card-heading"), meta = rect(".favorite-meta");
        const price = rect(".favorite-price"), actions = rect(".favorite-actions");
        return {
          wide: card.parentElement!.clientWidth >= 580,
          headingBottom: heading.bottom, headingRight: heading.right,
          metaBottom: meta.bottom, priceTop: price.top, priceLeft: price.left,
          priceRight: price.right, actionsLeft: actions.left,
          priceBottom: price.bottom, actionsTop: actions.top,
          actionHeight: rect(".favorite-open-action").height,
          contained: [heading, meta, price, actions].every(area => area.left >= bounds.left && area.right <= bounds.right && area.bottom <= bounds.bottom),
        };
      }));
      for (const card of geometry) {
        expect(card.contained).toBe(true);
        expect(card.metaBottom).toBeLessThanOrEqual(card.headingBottom);
        expect(card.actionHeight).toBe(card.wide ? 36 : 44);
        expect(card.priceRight < card.actionsLeft || card.priceBottom < card.actionsTop).toBe(true);
        if (card.wide) {
          expect(card.headingRight).toBeLessThan(card.priceLeft);
          expect(card.priceRight).toBeCloseTo(geometry[0].priceRight, 1);
          expect(card.actionsLeft).toBeCloseTo(geometry[0].actionsLeft, 1);
        } else {
          expect(card.headingBottom).toBeLessThan(card.priceTop);
        }
      }
      if (width === 360) expect(geometry[0].priceRight).toBeLessThan(geometry[0].actionsLeft);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width === 390 || width === 1366 || (width === 360 && theme === "light")) {
        await page.screenshot({ path: "artifacts/qa/favorite-adaptive/" + theme + "-" + width + ".png" });
      }
    }
  }
  await cards.filter({ hasText: "R$ 0,00" }).getByRole("button", { name: longName, exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: longName, exact: true })).toBeVisible();
  const updated = await (await page.request.get("/api/app")).json();
  for (const favorite of updated.favorites.filter((f: { name: string }) => f.name.startsWith("Alinhamento QA"))) {
    expect((await page.request.post("/api/app", { headers, data: { operation: "favorite.delete", workspaceId, id: favorite.id } })).ok()).toBe(true);
  }
});
