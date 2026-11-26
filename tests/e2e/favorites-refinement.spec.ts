import { test, expect } from "@playwright/test";
import { login } from "./helpers";

for (const width of [1440, 390]) {
  test(`favorite draft, validation and focus recovery at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    const create = page.getByRole("button", { name: "Novo favorito", exact: true });
    await create.click();
    if (width >= 768) await expect(page.getByLabel("Link do produto", { exact: true })).toBeFocused();
    else await expect(page.getByRole("heading", { name: "Novo favorito", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Salvar favorito", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Link do produto", exact: true })).toBeFocused();
    await expect(page.getByRole("textbox", { name: "Link do produto", exact: true })).toHaveAttribute("aria-invalid", "true");
    await page.getByLabel("Nome do produto", { exact: true }).fill("Rascunho que deve permanecer");
    await page.keyboard.press("Escape");
    const confirm = page.getByRole("dialog", { name: "Descartar alterações?", exact: true });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(page.getByLabel("Nome do produto", { exact: true })).toHaveValue("Rascunho que deve permanecer");
    await page.getByRole("button", { name: "Fechar", exact: true }).click();
    await confirm.getByRole("button", { name: "Descartar alterações", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(create).toBeFocused();
    await page.getByRole("button", { name: "Nike Vomero 18", exact: true }).click();
    await page.getByRole("button", { name: "Editar favorito", exact: true }).click();
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Nike Vomero 18", exact: true })).toBeFocused();
    await expect(page.getByTestId("favorites-content").getByRole("button", { name: /^Excluir/ })).toHaveCount(0);
  });

  test(`favorite filters are visible, removable and survive reload at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    await page.getByLabel("Buscar favoritos").fill("Uniqlo");
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await page.getByLabel("Preço", { exact: true }).selectOption("no");
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await expect(page.getByRole("button", { name: "Remover filtro Sem preço", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Buscar favoritos")).toHaveValue("Uniqlo");
    await expect(page.getByTestId("favorite")).toHaveCount(1);
    await page.getByRole("button", { name: "Remover filtro Sem preço", exact: true }).click();
    await expect(page.getByLabel("Buscar favoritos")).toHaveValue("Uniqlo");
    await page.getByRole("button", { name: "Limpar busca", exact: true }).click();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    const visibleCollections = page.locator(".favorites-screen select").filter({ visible: true });
    const names = await visibleCollections.evaluateAll(selects => selects.map(select => (select as HTMLSelectElement).labels?.[0]?.textContent));
    expect(names.filter(name => name === "Coleção")).toHaveLength(1);
  });
}

test("collection drafts preserve the typed name when discard is cancelled", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Nova coleção", exact: true }).click();
  await page.getByLabel("Nome da coleção").fill("Coleção ainda não salva");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").last().getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.getByLabel("Nome da coleção")).toHaveValue("Coleção ainda não salva");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Descartar alterações", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("duplicate navigation protects the draft and deletion returns focus to results", async ({ page }) => {
  await login(page);
  const data = await (await page.request.get("/api/app")).json();
  const favorite = data.favorites.find((entry: { name: string }) => entry.name === "Nike Vomero 18");
  await page.getByRole("button", { name: "Novo favorito", exact: true }).click();
  await page.getByLabel("Link do produto").fill(favorite.url);
  await page.getByLabel("Nome do produto", { exact: true }).fill("Duplicata QA temporária");
  await expect(page.getByText("Este link já está nos favoritos", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ver existente", exact: true }).click();
  await page.getByRole("button", { name: "Descartar alterações", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Nike Vomero 18", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await page.getByRole("button", { name: "Novo favorito", exact: true }).click();
  await page.getByLabel("Link do produto").fill(favorite.url);
  await page.getByLabel("Nome do produto", { exact: true }).fill("Duplicata QA temporária");
  await page.getByRole("button", { name: "Salvar mesmo assim", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Duplicata QA temporária", exact: true }).click();
  await page.getByRole("button", { name: "Excluir favorito", exact: true }).click();
  await page.getByRole("dialog").last().getByRole("button", { name: "Excluir favorito", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".favorites-results-heading h2")).toBeFocused();
});

test("favorite purchase handoff keeps discovery criteria and offers an explicit return", async ({ page }) => {
  await login(page);
  await page.getByLabel("Buscar favoritos").fill("Uniqlo");
  await page.getByRole("button", { name: /^Meus/ }).click();
  await page.getByRole("link", { name: "Adicionar Camiseta Uniqlo à compra", exact: true }).click();
  await expect(page).toHaveURL(/returnTo=/);
  const createPurchase = page.getByRole("button", { name: "Criar compra", exact: true });
  const addDialog = page.getByRole("dialog", { name: "Adicionar à compra", exact: true });
  await expect(createPurchase.or(addDialog)).toBeVisible();
  if (await createPurchase.isVisible()) {
    await createPurchase.click();
    await page.getByRole("dialog").getByRole("button", { name: "Criar compra", exact: true }).click();
  }
  await expect(page.getByRole("dialog", { name: "Adicionar à compra", exact: true })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("link", { name: "Voltar aos favoritos", exact: true }).click();
  await expect(page.getByLabel("Buscar favoritos")).toHaveValue("Uniqlo");
  await expect(page.getByRole("button", { name: /^Meus/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("favorite")).toHaveCount(1);
});

test("saving an edit that leaves the search returns focus to the results", async ({ page }) => {
  await login(page);
  const headers = { Origin: "http://localhost:3100" };
  const workspaceId = (await (await page.request.get("/api/app")).json()).workspaceId;
  const response = await page.request.post("/api/app", { headers, data: { operation: "favorite.save", workspaceId, input: { name: "Focus fallback original", url: "https://example.com/focus-fallback", priceCents: null } } });
  expect(response.ok()).toBe(true);
  await page.reload();
  await page.getByLabel("Buscar favoritos").fill("Focus fallback original");
  const id = await page.getByTestId("favorite").getAttribute("id");
  await page.getByRole("button", { name: "Editar Focus fallback original", exact: true }).click();
  await page.getByLabel("Nome do produto", { exact: true }).fill("Focus fallback renamed");
  await page.getByRole("button", { name: "Salvar favorito", exact: true }).click();
  await expect(page.getByTestId("favorite")).toHaveCount(0);
  await expect(page.locator(".favorites-results-heading h2")).toBeFocused();
  expect((await page.request.post("/api/app", { headers, data: { operation: "favorite.delete", workspaceId, id: id!.slice("favorite-".length) } })).ok()).toBe(true);
});
