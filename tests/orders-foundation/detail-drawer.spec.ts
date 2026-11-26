import { expect, test } from "@playwright/test";

for (const width of [390, 1024, 1500]) {
  test(`individual order uses the Favorites drawer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Abrir detalhe sintético" });
    const list = page.locator(".qa-table");
    const before = await list.boundingBox();
    await trigger.click();
    const drawer = page.getByRole("dialog", { name: "Detalhes do item", exact: true });
    await expect(drawer).toHaveClass(/orders-detail-sheet/);
    await expect(drawer).not.toHaveClass(/orders-bottom-sheet/);
    await expect(page.locator(".orders-desktop-panel")).toHaveCount(0);
    await expect.poll(async () => Math.round((await drawer.boundingBox())!.x)).toBe(Math.max(0, width - 500));
    const bounds = (await drawer.boundingBox())!;
    expect(bounds.y).toBe(0);
    expect(bounds.height).toBe(900);
    expect((await list.boundingBox())!.width).toBeCloseTo(before!.width, 0);
    await page.screenshot({ path: `artifacts/qa/order-detail-drawer-${width}.png` });
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await trigger.click();
    await expect(drawer).toBeVisible();
    expect(await drawer.evaluate(element => Number.parseFloat(getComputedStyle(element).animationDuration))).toBeLessThanOrEqual(0.001);
    await drawer.getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(trigger).toBeFocused();
  });
}
