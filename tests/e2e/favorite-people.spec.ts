import { expect, test } from "@playwright/test";
import type { ClientData } from "@/lib/domain/services";
import { login } from "./helpers";

const viewports = [[360, 800], [390, 844], [430, 932], [768, 1024], [1366, 768], [1920, 1080]];

test("participant chips compose with filters and stay within the viewport in both themes", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);
  const rail = page.getByRole("group", { name: "Filtrar favoritos por pessoa" });
  const context = page.locator(".favorites-results-heading");
  const all = rail.getByRole("button", { name: /^Todos / });
  const mine = rail.getByRole("button", { name: /^Meus / });
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await mine.focus();
  await expect(mine).toBeFocused();
  await page.keyboard.press("Space");
  await expect(context.getByRole("heading")).toHaveText("Meus favoritos");
  await expect(mine).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Buscar favoritos" }).fill("Uniqlo");
  await expect(context.getByRole("status")).toHaveText("1 produto");
  await expect(page.getByTestId("favorite")).toHaveCount(1);
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  await page.getByLabel("Preço", { exact: true }).selectOption("yes");
  await expect(context.getByRole("status")).toHaveText("0 produtos");
  await page.getByLabel("Preço", { exact: true }).selectOption("");
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  await page.getByRole("button", { name: "Limpar busca", exact: true }).click();
  await all.click();
  await rail.locator(".favorite-person").first().click();
  await expect(context.getByRole("heading")).toHaveText(/^Favoritos de /);

  for (const theme of ["light", "dark"]) {
    await page.evaluate(value => {
      localStorage.setItem("loti.theme", value);
      window.dispatchEvent(new StorageEvent("storage", { key: "loti.theme", newValue: value }));
    }, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      expect(await rail.getByRole("button").evaluateAll(chips => chips.map(chip => chip.getBoundingClientRect().height)))
        .toEqual(Array(await rail.getByRole("button").count()).fill(width < 768 ? 44 : 42));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width === 390 || width === 1366) {
        await page.screenshot({ path: `artifacts/qa/favorite-people/${theme}-${width}.png`, animations: "disabled" });
      }
    }
  }
});

test("favorites help sits beside the desktop action and above the mobile action", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await login(page);
  const help = page.getByRole("button", { name: "Ajuda com Favoritos", exact: true });
  const add = page.getByRole("button", { name: "Novo favorito", exact: true });
  const panel = page.getByRole("complementary", { name: "Ajuda com Favoritos", exact: true });
  await expect(help).toBeVisible();
  const desktopHelp = (await help.boundingBox())!;
  const desktopAdd = (await add.boundingBox())!;
  expect(desktopHelp.x + desktopHelp.width).toBeLessThan(desktopAdd.x);
  expect(Math.abs(desktopHelp.y + desktopHelp.height / 2 - desktopAdd.y - desktopAdd.height / 2)).toBeLessThan(2);
  await page.screenshot({ path: "artifacts/qa/favorite-people/help-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileHelp = (await help.boundingBox())!;
  const mobileAdd = (await add.boundingBox())!;
  expect(mobileHelp.width).toBeLessThan(mobileAdd.width);
  expect(mobileHelp.y + mobileHelp.height).toBeLessThan(mobileAdd.y);
  expect(Math.abs(mobileHelp.x + mobileHelp.width / 2 - mobileAdd.x - mobileAdd.width / 2)).toBeLessThan(2);
  await expect(help).toHaveCSS("border-radius", "50%");
  await page.screenshot({ path: "artifacts/qa/favorite-people/help-mobile.png" });
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeFocused();
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
});

test("participant chips keep long duplicate names distinct and scroll to the selected person", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await login(page);
  const data = await (await page.request.get("/api/app")).json() as ClientData;
  const longName = "MaximilianoMaximilianoMaximiliano Ensaio";
  const participants = Array.from({ length: 20 }, (_, index) => ({
    id: `fixture-${String(index).padStart(2, "0")}`,
    name: index < 18 ? `Participante ensaio ${index + 1}` : longName,
  }));
  let fixtureMembers: ClientData["members"] = [data.currentUser];
  let fixtureFavorites = data.favorites;
  await page.route("**/api/app", route => route.fulfill({ json: { ...data, members: fixtureMembers, favorites: fixtureFavorites } }));
  const rail = page.getByRole("group", { name: "Filtrar favoritos por pessoa" });
  for (const size of [0, 1, 2, 4, 10, 20]) {
    fixtureMembers = [data.currentUser, ...participants.slice(0, size)];
    await expect.poll(async () => {
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      return rail.getByRole("button").count();
    }).toBe(size + 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
  const duplicates = rail.getByRole("button", { name: new RegExp(longName) });
  await expect(duplicates).toHaveCount(2);
  expect(await duplicates.locator(".favorite-person-name").allTextContents()).toEqual([
    "MaximilianoMaximilianoMaximiliano ·1", "MaximilianoMaximilianoMaximiliano ·2",
  ]);
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  await page.getByLabel("Pessoa", { exact: true }).selectOption("fixture-19");
  await expect(duplicates.last()).toHaveAttribute("aria-pressed", "true");
  expect(await duplicates.last().evaluate(chip => {
    const scrollArea = chip.parentElement!.getBoundingClientRect();
    return chip.getBoundingClientRect().right <= scrollArea.right;
  })).toBe(true);
  await expect(page.getByRole("heading", { name: `Favoritos de ${longName}` })).toBeVisible();
  await expect(page.locator(".favorites-results-heading").getByRole("status")).toHaveText("0 produtos");
  await expect(page.getByRole("heading", { name: "Nenhum favorito por aqui" })).toBeVisible();
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  await page.screenshot({ path: "artifacts/qa/favorite-people/critical-360.png", animations: "disabled" });

  const favorite = { ...data.favorites[0], id: "fixture-favorite", ownerId: "fixture-19" };
  fixtureFavorites = [...data.favorites, favorite];
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(duplicates.last()).toHaveAccessibleName(/1 favorito$/);
  await expect(duplicates.last()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".favorites-results-heading").getByRole("status")).toHaveText("1 produto");
  await expect(page.getByTestId("favorite")).toHaveCount(1);

  fixtureFavorites = data.favorites;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(duplicates.last()).toHaveAccessibleName(/0 favoritos$/);
  await expect(duplicates.last()).toHaveAttribute("aria-pressed", "true");

  const largeCounts = [8, 47, 100, 999];
  fixtureFavorites = [...data.favorites, ...largeCounts.flatMap((count, index) =>
    Array.from({ length: count }, (_, item) => ({ ...favorite, id: `fixture-${index}-favorite-${item}`, ownerId: participants[index].id })))];
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  for (const count of largeCounts) {
    const chip = rail.getByRole("button", { name: new RegExp(`, ${count} favoritos$`) });
    await expect(chip).toHaveCount(1);
    expect(await chip.locator("small").evaluate(label => {
      const box = label.getBoundingClientRect();
      const chip = label.parentElement!.getBoundingClientRect();
      return label.scrollWidth <= label.clientWidth && box.right < chip.right;
    })).toBe(true);
  }
  await expect(page.locator(".favorites-results-heading").getByRole("status")).toHaveText("0 produtos");
});
