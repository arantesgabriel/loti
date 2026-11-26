import { expect, test as base } from "@playwright/test";
import { createHash } from "node:crypto";

const workspaceId = "profile-qa-workspace";
const row = {
  id: "recarga-teste",
  cnyMinor: 27540,
  principalBrlCents: 20180,
  feeBrlCents: 202,
  availableCnyMinor: 470,
  recoverableCnyMinor: 0,
  assignedFeeBrlCents: 100,
  pendingFeeBrlCents: 102,
  occurredAt: "2026-10-21T13:20:00Z",
  recordedAt: "2026-10-22T14:30:00Z",
  reason: "Complemento de frete registrado pelo grupo.",
  method: "pix",
  feeMode: "percentage",
  feeBps: 100,
  externalReference: "LTI-TESTE-102",
  canReverse: false,
  funders: Array.from({ length: 4 }, (_, index) => ({
    personId: `financiador-${index}`,
    creditShareId: `parcela-${index}`,
    cnyMinor: 6885,
    principalBrlCents: 5045,
    feeBrlCents: index < 2 ? 51 : 50,
  })),
};

const test = base.extend<{ accountUrl: string }>({
  accountUrl: async ({ page, baseURL }, provide, info) => {
    const client = 1 + createHash("sha256").update(info.testId).digest()[0] % 254;
    const auth = await page.request.post("/api/auth/sign-in/email", {
      headers: { Origin: baseURL!, "X-Forwarded-For": `203.0.113.${client}` },
      data: { email: "profile-qa@loti.test", password: "Profile-QA-Old-2026!" },
    });
    expect(auth.ok()).toBe(true);
    const response = await page.request.post("/api/hubbuy/accounts", {
      headers: { Origin: baseURL! },
      data: { operation: "createAccount", workspaceId, label: `Recargas QA ${Date.now()}`, idempotencyKey: crypto.randomUUID(), confirmZeroBalance: true },
    });
    expect(response.ok()).toBe(true);
    await provide(`/packages/accounts?account=${encodeURIComponent((await response.json()).data.accountId)}`);
  },
});

test.describe.configure({ timeout: 90_000 });

test("Recargas mantém os valores, o contexto da conta e o foco no drawer", async ({ page, accountUrl }, info) => {
  await page.route("**/api/hubbuy/accounts/*/topups?*", route => route.fulfill({
    json: { data: { items: [row, { ...row, id: "sem-referencia", reason: "", externalReference: null, pendingFeeBrlCents: 0, reversed: true, funders: [] }], accountRevision: 0, nextAfterSequence: null } },
  }));
  await page.goto(accountUrl, { waitUntil: "domcontentloaded" });
  const section = page.getByRole("region", { name: "Recargas" });
  await expect(section.getByText("4 pessoas")).toBeVisible();
  await expect(section.getByText("Taxa pendente")).toContainText("1,02");
  await expect(section.getByText("Saldo disponível do lote").first()).toBeVisible();
  await expect(section.getByRole("button", { name: /Anular erro/ })).toHaveCount(0);

  for (const [width, height] of [[360, 800], [390, 844], [430, 932], [768, 1024], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const dark = width < 1000;
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), dark ? "dark" : "light");
    const first = section.getByRole("button", { name: /Ver detalhes da recarga/ }).first();
    expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    if (width === 390 || width === 1366) await section.screenshot({ path: info.outputPath(`cards-${width}.png`), animations: "disabled" });
    await first.click();
    const drawer = page.getByRole("dialog", { name: "Detalhe da recarga" });
    await expect(drawer.getByText("LTI-TESTE-102")).toBeAttached();
    await expect(drawer.getByText("Ocorrência", { exact: true })).toBeAttached();
    await expect(drawer.getByText("Registro", { exact: true })).toBeAttached();
    const body = drawer.locator(".surface-body");
    await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(drawer.getByText("LTI-TESTE-102")).toBeInViewport();
    await expect(drawer.getByRole("button", { name: "Fechar detalhes" })).toBeInViewport();
    expect(await body.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    if (width === 390 || width === 1366) {
      await body.evaluate(el => { el.scrollTop = 0; });
      await drawer.screenshot({ path: info.outputPath(`drawer-${width}.png`), animations: "disabled" });
    }
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(first).toBeFocused();
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await section.getByRole("button", { name: /Ver detalhes da recarga/ }).last().click();
  await expect(page.getByRole("dialog")).toContainText("Nenhuma referência de comprovante registrada.");
  await expect(page.getByRole("dialog")).toContainText("Recarga anulada");
});

test("Recargas mostra o skeleton e descarta a leitura pendente na troca de conta", async ({ page, accountUrl, baseURL }) => {
  const other = await page.request.post("/api/hubbuy/accounts", {
    headers: { Origin: baseURL! },
    data: { operation: "createAccount", workspaceId, label: "Segunda conta de Recargas QA", idempotencyKey: crypto.randomUUID(), confirmZeroBalance: true },
  });
  expect(other.ok()).toBe(true);
  const otherId = (await other.json()).data.accountId as string;
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/hubbuy/accounts/*/topups?*", async route => {
    const otherAccount = new URL(route.request().url()).pathname.endsWith(`/${otherId}/topups`);
    if (!otherAccount) await held;
    await route.fulfill({ json: { data: { items: otherAccount ? [] : [row], accountRevision: 0, nextAfterSequence: null } } }).catch(error => {
      if (otherAccount) throw error;
    });
  });
  try {
    await page.goto(accountUrl, { waitUntil: "domcontentloaded" });
    const section = page.getByRole("region", { name: "Recargas" });
    await expect(section.getByRole("status")).toContainText("Carregando recargas");
    await expect(section.getByText("Nenhuma recarga registrada nesta conta.")).toHaveCount(0);
    await page.getByRole("navigation", { name: "Contas HubBuy cadastradas" }).getByRole("button", { name: /Segunda conta de Recargas QA/ }).click();
    await expect(section.getByText("Nenhuma recarga registrada nesta conta.")).toBeVisible();
    release();
    await expect(section.getByText(row.reason)).toHaveCount(0);
  } finally {
    release();
  }
});

test("Recargas preserva a primeira página e repete o cursor que falhou", async ({ page, accountUrl }) => {
  let failMore = true;
  await page.route("**/api/hubbuy/accounts/*/topups?*", route => {
    const more = new URL(route.request().url()).searchParams.has("afterSequence");
    if (more && failMore) {
      failMore = false;
      return route.fulfill({ status: 503, json: { error: "Próxima página indisponível" } });
    }
    return route.fulfill({ json: { data: {
      items: [more ? { ...row, id: "segunda-recarga", reason: "Recarga da próxima página" } : row],
      accountRevision: 0,
      nextAfterSequence: more ? null : 28,
    } } });
  });
  await page.goto(accountUrl, { waitUntil: "domcontentloaded" });
  const section = page.getByRole("region", { name: "Recargas" });
  await section.getByRole("button", { name: "Ver mais recargas" }).click();
  await expect(section.getByRole("alert")).toHaveText("Próxima página indisponível");
  await expect(section.getByText(row.reason)).toBeVisible();
  await section.getByRole("button", { name: "Tentar carregar recargas" }).click();
  await expect(section.getByText("Recarga da próxima página")).toBeVisible();
  await expect(section.getByText(row.reason)).toBeVisible();
});

test("Recargas termina a transição no valor confirmado após atualização da revisão", async ({ page, accountUrl }) => {
  let updated = false;
  await page.route("**/api/hubbuy/accounts/*/topups?*", route => {
    if (new URL(route.request().url()).searchParams.has("afterSequence")) updated = true;
    return route.fulfill({ json: { data: {
      items: [updated ? { ...row, cnyMinor: 32040 } : row],
      accountRevision: updated ? 1 : 0,
      nextAfterSequence: updated ? null : 20,
    } } });
  });
  await page.goto(accountUrl, { waitUntil: "domcontentloaded" });
  const section = page.getByRole("region", { name: "Recargas" });
  await section.getByRole("button", { name: "Ver mais recargas" }).click();
  const amount = section.locator(".topup-amount");
  await expect(amount.locator(".sr-only")).toContainText("320,40");
  await expect(amount.locator("[aria-hidden]")).toContainText("320,40");
  await expect(section.getByRole("button", { name: "Ver mais recargas" })).toHaveCount(0);
});

test("Recargas usa o registro real autorizado e o aviso fica junto ao saldo", async ({ page, accountUrl, baseURL }) => {
  const accountId = new URL(accountUrl, baseURL!).searchParams.get("account");
  const accountEndpoint = `/api/hubbuy/accounts/${accountId}`;
  const app = await page.request.get("/api/app");
  expect(app.ok()).toBe(true);
  const account = await page.request.get(`${accountEndpoint}?workspaceId=${workspaceId}`);
  expect(account.ok()).toBe(true);
  const personId = (await app.json()).currentUser.id as string;
  const revision = (await account.json()).data.account.revision as number;
  const response = await page.request.post(`${accountEndpoint}/topups`, {
    headers: { Origin: baseURL! },
    data: {
      operation: "record", workspaceId,
      command: {
        expectedRevision: revision, idempotencyKey: crypto.randomUUID(),
        occurredAt: "2026-10-21T13:20:00Z", reason: "Recarga sintética registrada para verificar o aviso.",
        cnyMinor: 12000, method: "pix",
        receipt: { mode: "principal_and_fee", principalBrlCents: 7000, feeBrlCents: 70 },
        fee: { mode: "percentage", bps: 100 },
        funders: [{ personId, cnyMinor: 12000, principalBrlCents: 7000, feeBrlCents: 70 }],
        externalReference: "RECARGA-AVISO-QA", confirmedNoReference: false, confirmedReceived: true,
      },
    },
  });
  expect(response.ok()).toBe(true);
  await page.goto(accountUrl, { waitUntil: "domcontentloaded" });
  const section = page.getByRole("region", { name: "Recargas" });
  await expect(section.getByText("Profile QA", { exact: true })).toBeVisible();
  await expect(section.getByRole("button", { name: "Anular erro de registro" })).toBeEnabled();
  const notice = page.locator(".hubbuy-balance-card + .hubbuy-account-notice");
  await expect(notice).toContainText("Esta conta tem saldo.");
  await expect(section.locator(".hubbuy-account-notice")).toHaveCount(0);
});
