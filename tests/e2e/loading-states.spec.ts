import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("login keeps the button size, prevents a second write and recovers after failure", async ({ page }) => {
  let release!: () => void;
  const response = new Promise<void>(resolve => { release = resolve; });
  let attempts = 0;
  await page.route("**/api/auth/sign-in/email", async route => {
    attempts++;
    await response;
    await route.fulfill({ status: 401, json: { message: "Credenciais inválidas." } });
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("loading@loti.test");
  await page.getByLabel("Senha", { exact: true }).fill("local-fixture-only");
  const submit = page.locator('button[type="submit"]');
  const size = () => submit.evaluate(button => {
    const { offsetWidth, offsetHeight } = button as HTMLButtonElement;
    return { width: offsetWidth, height: offsetHeight };
  });
  const before = await size();
  try {
    await submit.click();
    await expect(page.getByRole("button", { name: "Entrando…" })).toBeDisabled();
    expect(await size()).toEqual(before);
    await page.locator("form").evaluate(form => (form as HTMLFormElement).requestSubmit());
  } finally {
    release();
  }
  await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeEnabled();
  await expect(page.getByText("Email ou senha incorretos.")).toBeVisible();
  expect(attempts).toBe(1);
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
  test(`package loading keeps navigation and recovers from a failed request at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page);
    let release!: () => void;
    const firstResponse = new Promise<void>(resolve => { release = resolve; });
    let attempts = 0;
    await page.route("**/api/logistics/packages?*", async route => {
      if (++attempts === 1) {
        await firstResponse;
        await route.fulfill({ status: 503, json: { error: "Pacotes indisponíveis." } });
      } else {
        await route.continue();
      }
    });

    await page.goto("/packages");
    try {
      await expect(page.getByRole("status").filter({ hasText: "Carregando pacotes" })).toHaveCount(1);
      await expect(page.getByRole("navigation", { name: viewport.width < 768 ? "Navegação móvel" : "Principal" })).toBeVisible();
      await expect(page.getByText("Nenhum pacote por aqui ainda")).toHaveCount(0);
      await expect(page.locator(".orders-package-card .loading-skeleton").first()).toHaveCSS("animation-name", "none");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    } finally {
      release();
    }
    const retry = page.getByRole("button", { name: "Tentar novamente" });
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(page.getByRole("status").filter({ hasText: "Carregando pacotes" })).toHaveCount(0);
    await expect(retry).toHaveCount(0);
    expect(attempts).toBeGreaterThanOrEqual(2);
  });
}
