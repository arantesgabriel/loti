import {readFileSync} from "node:fs";
import {test,expect,type Page} from "@playwright/test";
const fixture=JSON.parse(readFileSync(process.env.FREIGHT_REVIEW_MANIFEST??"data/freight-review-main.sqlite.scenario.json","utf8"));
async function confirm(page:Page, approval=/Conferi os valores/, action="Confirmar registro"){await page.getByRole("button",{name:"Conferir prévia",exact:true}).click();await expect(page.getByRole("heading",{name:"Confira antes de confirmar"})).toBeVisible();await expect(page.getByRole("button",{name:action,exact:true})).toBeDisabled();await page.getByLabel(approval).check();await expect(page.getByRole("heading",{name:"Confira antes de confirmar"})).toBeVisible();await page.getByRole("button",{name:action,exact:true}).click();}
async function capture(page:Page, name:string, section:string) {
  const viewport=page.viewportSize()!;
  const initialTheme=await page.evaluate(()=>document.documentElement.dataset.theme);
  for (const width of [390,1440]) {
    await page.setViewportSize({width,height:900});
    await page.locator(section).scrollIntoViewIfNeeded();
    for (const theme of ["light","dark"]) {
      await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;},theme);
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:`artifacts/freight-review/${name}-${theme}-${width}.png`,animations:"disabled"});
    }
  }
  await page.evaluate(theme=>{if(theme)document.documentElement.dataset.theme=theme;else delete document.documentElement.dataset.theme;},initialTheme);
  await page.setViewportSize(viewport);
}
test("30 physical units: topup, freight, native settlement, conversion and actual receipts",async({page})=>{
  await page.goto("/login");await page.getByLabel("Email",{exact:true}).fill(fixture.login);await page.getByLabel("Senha",{exact:true}).fill(fixture.password);await page.getByRole("button",{name:"Entrar",exact:true}).click();await page.waitForURL("**/favorites");
  await page.goto("/packages/accounts");
  const beforeCancel=(await (await page.request.get(`/api/hubbuy/accounts/${fixture.accountId}?workspaceId=${fixture.workspaceId}`)).json()).data;
  await page.getByRole("button",{name:"Registrar recarga",exact:true}).click();await page.getByRole("button",{name:"Cancelar",exact:true}).click();
  const afterCancel=(await (await page.request.get(`/api/hubbuy/accounts/${fixture.accountId}?workspaceId=${fixture.workspaceId}`)).json()).data;expect(afterCancel.account.revision).toBe(beforeCancel.account.revision);expect(afterCancel.account.balanceCnyMinor).toBe(beforeCancel.account.balanceCnyMinor);
  await page.getByRole("button",{name:"Registrar recarga",exact:true}).click();
  await page.getByLabel("CNY recebidos",{exact:true}).fill("398,30");await page.getByLabel("Valores do comprovante").selectOption("total_with_fee");await page.getByLabel("Total pago em BRL").fill("352,42");await page.getByLabel("Referência externa",{exact:true}).fill("synthetic-review-topup");await page.getByLabel("Motivo / descrição").fill("Synthetic review received topup");
  let lost=false;await page.route(`**/api/hubbuy/accounts/${fixture.accountId}/topups`,async route=>{if(route.request().method()==="POST"&&route.request().postDataJSON().operation==="record"&&!lost){lost=true;const response=await route.fetch();expect(response.ok()).toBe(true);await route.fulfill({status:503,json:{error:"Synthetic lost response"}});}else await route.continue();});
  await confirm(page);await expect(page.getByRole("heading",{name:"Tentativa pendente"})).toBeVisible();await page.getByRole("button",{name:"Conferir tentativa pendente"}).click();await expect(page.getByRole("dialog")).toHaveCount(0);expect(lost).toBe(true);
  await page.goto(`/packages/detail/${fixture.packageId}`);await page.getByRole("tab",{name:"Participantes"}).click();await page.getByRole("button",{name:"Registrar pagamento à HubBuy",exact:true}).click();await page.getByLabel("Frete total em CNY").fill("768,60");await page.getByRole("button",{name:"Sugerir saldo antigo antes da recarga nova"}).click();await page.getByLabel("Referência do pagamento").fill("synthetic-review-freight");await page.getByLabel("Motivo / descrição").fill("Synthetic observed freight payment");
  await page.getByRole("button",{name:"Conferir prévia",exact:true}).click();await expect(page.locator(".financial-review")).toContainText("641,06");
  await capture(page,"funding-preview",".financial-review h3");
  const financeUrl=`/api/logistics/packages/${fixture.packageId}/finance?workspaceId=${fixture.workspaceId}`,beforeRace=(await(await page.request.get(financeUrl)).json()).data;
  async function mutateContent(operation:"close_content"|"reopen_content", revision:number, key:string) {
    const response=await page.request.post(`/api/logistics/packages/${fixture.packageId}`,{headers:{origin:"http://localhost:3147"},data:{workspaceId:fixture.workspaceId,idempotencyKey:key,command:{operation,expectedRevision:revision,confirmed:true,reason:"Synthetic independent package revision"}}});
    expect(response.ok(),await response.text()).toBe(true);
  }
  const wasClosed=!!beforeRace.freight.pkg.contentClosedAt;
  await mutateContent(wasClosed?"reopen_content":"close_content",beforeRace.freight.pkg.revision,"synthetic-content-race");
  const raceState=(await(await page.request.get(financeUrl)).json()).data;
  await mutateContent(wasClosed?"close_content":"reopen_content",raceState.freight.pkg.revision,"synthetic-content-restore");
  await page.getByLabel(/Autorizo os financiamentos/).check();await page.getByRole("button",{name:"Confirmar registro",exact:true}).click();await expect(page.getByRole("alert")).toContainText("pacote mudou");expect((await(await page.request.get(financeUrl)).json()).data.freight.payment).toBeFalsy();
  await confirm(page,/Autorizo os financiamentos/);await expect(page.getByRole("dialog")).toHaveCount(0);
  const paid=(await(await page.request.get(financeUrl)).json()).data;
  if(paid.freight.pkg.contentClosedAt)await mutateContent("reopen_content",paid.freight.pkg.revision,"synthetic-paid-open");
  await page.reload();
  await page.getByRole("tab",{name:"Participantes"}).click();
  await expect(page.getByRole("button",{name:"Conferir acerto",exact:true})).toBeDisabled();
  await expect(page.getByRole("link",{name:"Feche o conteúdo"})).toBeVisible();
  await page.getByRole("tab",{name:"Produtos"}).click();
  await page.locator("#package-close-content").scrollIntoViewIfNeeded();
  await capture(page,"paid-open","#package-close-content");
  await page.locator("#package-close-content").click();
  await page.getByLabel("Motivo do registro").fill("Synthetic final content closure");
  await page.getByRole("dialog").getByRole("button",{name:"Confirmar",exact:true}).click();
  await page.getByRole("tab",{name:"Participantes"}).click();
  await page.getByRole("button",{name:"Conferir acerto",exact:false}).scrollIntoViewIfNeeded();await capture(page,"settlement-ready","#settlement-review");
  await page.getByRole("button",{name:"Conferir acerto",exact:false}).click();await page.getByLabel("Forma de acerto").selectOption("centralized");await page.getByRole("combobox",{name:"Centralizador",exact:true}).selectOption(fixture.people[0]);await page.getByLabel("Motivo / descrição").fill("Synthetic native settlement");await confirm(page,/Confirmo a compensação/,"Emitir acerto");await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button",{name:"Ações do acerto"}).click();await page.getByRole("menuitem",{name:"Revisar / converter acerto"}).click();await page.getByLabel("Conversão para o acerto").selectOption("topup");await page.getByRole("combobox",{name:"Recarga de referência",exact:true}).selectOption({index:1});await page.getByLabel("Origem / motivo do par").fill("Synthetic topup captured reference");await page.getByLabel("Motivo / descrição").fill("Synthetic settlement converted");await confirm(page,/Confirmo a compensação/,"Emitir acerto");await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("tab",{name:"Visão geral"}).click();
  const balances = (await (await page.request.get(financeUrl)).json()).data;
  const customsPayment = await page.request.post(`/api/logistics/packages/${fixture.packageId}`, {
    headers: { origin: "http://localhost:3147" },
    data: { workspaceId: fixture.workspaceId, idempotencyKey: "customs-paid-v22", command: {
      operation: "pay_charge", charge: "customs", amountCents: 4500, paymentMethod: "pix", feeBps: 0,
      expectedRevision: balances.freight.pkg.revision, reason: "Pagamento sintético da Receita", confirmed: true,
    } },
  });
  expect(customsPayment.ok(), await customsPayment.text()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: /Encerramento financeiro.*Existem pendências/ }).click();
  await expect(page.getByRole("dialog").getByText("Quite os repasses do frete.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Financiamento do frete", exact: true }).click();
  const funders = page.getByRole("dialog").locator(".package-v22-funders");
  await expect(funders.getByRole("listitem")).toHaveCount(4);
  await expect(funders.getByRole("listitem").first()).toContainText(/Saldo HubBuy.*R\$/);
  await capture(page, "financing-sources", ".package-v22-funding-hero");
  await page.keyboard.press("Escape");
  const ring = page.locator(".package-v22-ring");
  const previousRing = await ring.evaluate(node => node.style.background);
  await page.locator("#package-distribution-components").getByRole("button", { name: /Receita Federal/ }).click();
  expect(await ring.evaluate(node => node.style.background)).not.toBe(previousRing);
  await page.getByRole("button",{name:/Memória de cálculo/}).click();await page.getByRole("button",{name:"Conferir cálculo por unidade",exact:true}).click();await expect(page.getByRole("list",{name:"Parcelas capturadas"})).toBeVisible();expect(await page.getByRole("list",{name:"Parcelas capturadas"}).getByRole("listitem").count()).toBeLessThanOrEqual(100);
  await page.getByRole("dialog").getByRole("button",{name:"Fechar",exact:true}).click();
  for (const [width, height] of [[360,800],[390,844],[430,932],[768,1024],[1366,768],[1920,1080]]) {
    await page.setViewportSize({width,height});
    const layout = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const stack = rect(".package-v22-overview-stack");
      const distribution = rect(".package-v22-distribution");
      const logistics = rect(".package-v22-logistics");
      const funding = rect(".package-v22-funding");
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        overview: distribution.left > stack.left
          ? Math.abs(distribution.top - stack.top) <= 1 && Math.abs(distribution.bottom - stack.bottom) <= 1
          : distribution.top >= stack.bottom,
        finance: funding.left > logistics.left
          ? Math.abs(funding.top - logistics.top) <= 1 && Math.abs(funding.bottom - logistics.bottom) <= 1
          : funding.top >= logistics.bottom,
      };
    });
    expect(layout).toEqual({ overflow: false, overview: true, finance: true });
    await page.screenshot({path:`artifacts/freight-review/settlement-${width}.png`,fullPage:true});
  }
  await receiveAll(page);
  await page.getByRole("tab", { name: "Visão geral" }).click();
  await expect(page.getByRole("button", { name: /Encerramento financeiro.*Pronto para encerrar/ })).toBeVisible();
  await page.getByRole("button", { name: "Atualizar etapa" }).click();
  await page.getByRole("radio", { name: /^A caminho\b/ }).check();
  await page.getByRole("button", { name: "Salvar etapa" }).click();
  await expect(page.locator(".package-v22-logistics [aria-current=step]")).toHaveText("A caminho");
});

async function receiveAll(page:Page){
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole("tab",{name:"Participantes"}).click();
  let partial=false;
  const transfers = page.getByRole("button", { name: "Registrar transferência", exact: true });
  while (await transfers.count()) {
    const buyer = page.locator(".package-transfer-list > li").filter({ hasText: "Pessoa B" })
      .getByRole("button", { name: "Registrar transferência", exact: true });
    const button = !partial && await buyer.count() ? buyer : transfers.first();
    try {
      if (await button.isDisabled({ timeout: 2000 })) break;
    } catch (error) {
      if (await button.count()) throw error;
      continue;
    }
    if(!partial){
      await page.setViewportSize({width:390,height:844});
      await button.click();
      const dialog=page.getByRole("dialog");
      await expect(dialog.getByRole("button",{name:"Fechar",exact:true})).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(dialog.getByLabel("BRL efetivamente transferidos")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(button).toBeFocused();
    }
    const partialAmount=await buyer.count()?"100,00":"1,00";
    await button.click();
    const firstReceipt=!partial;
    if(firstReceipt){await expect(page.getByLabel("BRL efetivamente transferidos")).toHaveValue("");await page.getByLabel("BRL efetivamente transferidos").fill(partialAmount);await expect(page.getByRole("dialog")).toContainText("Restante após o PIX");partial=true;}else await page.getByRole("button",{name:"Usar valor em aberto"}).click();
    await page.getByLabel("Motivo / descrição").fill("Synthetic actual bank transfer observed");
    if (firstReceipt) {
      const endpoint = `**/api/logistics/packages/${fixture.packageId}/finance`;
      let rejected = false;
      await page.route(endpoint, async route => {
        if (route.request().method() === "POST" && route.request().postDataJSON().operation === "receipt.record" && !rejected) {
          rejected = true;
          await route.fulfill({ status: 422, json: { error: "Registro sintético recusado" } });
        } else {
          await route.continue();
        }
      });
      await confirm(page,/Conferi os valores/,"Confirmar PIX");
      await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Registro sintético recusado");
      await expect(page.locator(".package-receipt-status")).toHaveText("");
      await page.unroute(endpoint);
    }
    await confirm(page,/Conferi os valores/,"Confirmar PIX");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".package-receipt-status")).toHaveText("Transferência registrada.");
    if(firstReceipt){await page.reload();await page.getByRole("tab",{name:"Participantes"}).click();await page.getByRole("button",{name:"Ver todos",exact:true}).click();await expect(page.getByRole("dialog").locator(".financial-claims")).toContainText("Parcialmente acertado");await page.keyboard.press("Escape");await page.locator("#acerto-frete").scrollIntoViewIfNeeded();await capture(page,"partial-reload","#acerto-frete h3");}
  }
  await expect(page.locator("#acerto-frete")).toContainText("Sem saldo em aberto");
  await expect(page.locator("#acerto-frete .package-amount-visual")).toHaveText(/0,00/);
  await page.getByRole("button",{name:"Ver todos",exact:true}).click();
  await expect(page.getByRole("dialog").locator(".financial-claims")).toContainText("Acertado");
  await page.keyboard.press("Escape");
  await page.locator("#acerto-frete").scrollIntoViewIfNeeded();await capture(page,"paid-claims","#acerto-frete h3");
  await page.evaluate(()=>{localStorage.setItem("loti.theme","dark");});await page.reload();await expect(page.getByRole("heading",{name:"Financiamento do frete",exact:true})).toBeVisible();await page.setViewportSize({width:390,height:1000});await page.screenshot({path:"artifacts/freight-review/receipts-dark-390.png",fullPage:true});
}

test("remaining real receipts on an already converted review fixture",async({page})=>{
  test.skip(process.env.FREIGHT_REVIEW_RECEIPTS_ONLY!=="1","Run only against a previously converted synthetic fixture.");
  await page.goto("/login");await page.getByLabel("Email",{exact:true}).fill(fixture.login);await page.getByLabel("Senha",{exact:true}).fill(fixture.password);await page.getByRole("button",{name:"Entrar",exact:true}).click();await page.waitForURL("**/favorites");await page.goto(`/packages/detail/${fixture.packageId}`);await expect(page.getByRole("heading",{name:"Financiamento do frete",exact:true})).toBeVisible();await receiveAll(page);
});
