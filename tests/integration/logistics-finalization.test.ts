import {it,expect} from "vitest";
import {and,eq} from "drizzle-orm";
import {migrate} from "drizzle-orm/libsql/migrator";
import {fixture} from "./helpers";
import * as s from "@/lib/db/schema";
import {packageCostServices} from "@/lib/domain/package-cost-services";
import {warehouseServices,warehouseQuerySchema} from "@/lib/domain/warehouse-services";
import {warehousePage} from "@/lib/domain/warehouse-query";
import {logisticsPackageServices} from "@/lib/domain/logistics-package-services";
import {hubbuyBalanceServices} from "@/lib/domain/hubbuy-balance-services";
import {readWorkflowFinancialSummary,addWorkflowMoney} from "@/lib/domain/logistics-financials";
import {listLogisticsPackages} from "@/lib/domain/logistics-package-list";
import {packageCostComposition} from "@/lib/domain/logistics-package-cost-composition";
import { readPackageReconciliation } from "@/lib/domain/logistics-package-reconciliation";
import {verifyDatabase} from "../../scripts/database-verification";
import {randomUUID} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";

async function legacy(stage:"preparing"|"sent"|"received"="preparing",url=":memory:", weighted = false){
  const f=await fixture(url,"legacy",{localConcurrency:1});
  const purchase=await f.alice.savePurchase({name:"Legado financeiro QA"});
  await f.alice.saveManualItem({
    name:"Item compartilhado QA",url:"https://shop.test/qa",quantity:2,unitPriceCents:101,
    ...(weighted
      ? { sharingMode: "percentage", participants: [{ personId: "alice", percentageBps: 7500 }, { personId: "bob", percentageBps: 2500 }] }
      : { sharingMode: "equal", participants: [{ personId: "alice" }, { personId: "bob" }] }),
  });
  await f.alice.finalizePurchase(purchase.id,true);
  const costs=packageCostServices(f.db,"alice"),t=await costs.startTracking(purchase.id);let d=await costs.getTracking(t.id);
  d=await costs.saveItemCosts(t.id,{expectedRevision:d.tracking.revision,itemId:d.items[0].id,effectivePriceState:"known",effectivePriceUnitCents:101,chinaFreightState:"no_charge",chinaFreightUnitCents:null});
  d=await costs.saveCharge(t.id,d.productsCharge!.id,{expectedRevision:d.tracking.revision,chargeType:"products",paymentMethod:"pix"});
  d=await costs.markChargePaid(t.id,d.productsCharge!.id,{expectedRevision:d.tracking.revision});
  d=await costs.saveCharge(t.id,d.packages[0].brazilFreightCharge!.id,{expectedRevision:d.tracking.revision,chargeType:"brazil_freight",valueState:"known",amountCents:101,paymentMethod:"pix"});
  // Synthetic pre-cutover historical bootstrap: no known date to manufacture.
  if(stage!=="preparing")await f.db.update(s.purchasePackages).set({logisticsStatus:stage,contentSealSource:"legacy_locked",contentSealedAt:null,contentSealedBy:null}).where(eq(s.purchasePackages.id,d.packages[0].id)).run();
  const {accountId}=await hubbuyBalanceServices(f.db,"alice").createAccount({workspaceId:"workspace",idempotencyKey:"account-qa",label:"Conta QA",confirmZeroBalance:true});
  await migrate(f.db,{migrationsFolder:"./drizzle"});
  const warehouse=warehouseServices(f.db,"alice"),packages=logisticsPackageServices(f.db,"alice"),row=(await warehouse.list()).rows[0];
  await warehouse.execute("workspace","arrival",{operation:"receive",costItemId:row.costItemId,expectedRevision:row.revision,accountId,units:[0,1],reason:"Chegada conferida agora"});
  let pkg=await packages.get(d.packages[0].id);
  await packages.execute(pkg.pkg.id,"review",{operation:"review",expectedRevision:pkg.pkg.revision,accountId,reason:"Conta e conteúdo conferidos agora",confirmed:true});
  pkg=await packages.get(pkg.pkg.id);
  return {...f,warehouse,packages,pkg,accountId};
}

it("reconciles captured legacy item and people shares without inventing unit shares or counting the replaced charge twice", async () => {
  const f = await legacy("preparing", ":memory:", true);
  const id = f.pkg.pkg.id;
  const read = () => readPackageReconciliation(f.db, "alice", "workspace", id);
  try {
    const old = await read();
    const legacyCharge = old.components.find(row => row.key === "freight")!;
    expect(legacyCharge).toMatchObject({
      cents: 101, valueState: "known", paymentState: "pending",
      reconciliation: { itemCents: 101, unitCents: 0, personCents: 101, unitsComplete: false },
    });
    expect(old.allocations.filter(row => row.source === "legacy_bridge").every(row => row.unitIndex === null)).toBe(true);
    expect(old.items[0]).toMatchObject({ sourceQuantity: 2, reservedQuantity: 2 });
    expect(old.people.reduce((sum, row) => sum + row.knownCents, 0)).toBe(old.knownCents);
    await expect(readPackageReconciliation(f.db, "outsider", "workspace", id)).rejects.toMatchObject({ status: 403 });

    for (const [charge, valueState, amountCents, feeBps] of [["freight", "known", 5, 0], ["customs", "no_charge", null, null]] as const) {
      const detail = await f.packages.get(id);
      await f.packages.execute(id, `new-${charge}`, {
        operation: "record_charge", charge, valueState, amountCents, feeBps, paymentMethod: null,
        expectedRevision: detail.pkg.revision, reason: "Conferência sintética após migração",
      });
    }
    const both = await read();
    const pkg = await f.packages.get(id);
    await f.warehouse.execute("workspace", "partial-package-v22", {
      operation: "release", packageId: id, expectedRevision: pkg.pkg.revision,
      reservationIds: [pkg.reservations.find(row => row.unitIndex === 1)!.id], reason: "Retirada antes do envio",
    });
    const partial = await read();
    expect(partial.items[0]).toMatchObject({ sourceQuantity: 2, reservedQuantity: 1, participants: [{ weight: 7500 }, { weight: 2500 }] });
    expect(partial).toMatchObject({ complete: true, knownCents: 107 });
    expect(partial.items[0].units[0].knownCents).toBe(107);
    expect(partial.people.reduce((sum, row) => sum + row.knownCents, 0)).toBe(107);
    expect(partial.allocations.filter(row => row.component === "product"))
      .toEqual(both.allocations.filter(row => row.component === "product" && row.unitIndex === 0));
    expect(partial.allocations.some(row => row.source === "legacy_bridge")).toBe(false);
  } finally { f.client.close(); }
});

it("never reactivates legacy money or payment after known -> pending, including read-only operational verification",async()=>{
  const f=await legacy();try{
    expect((await readWorkflowFinancialSummary(f.db,"alice")).packageChargesCents).toBe(102);
    for(const [valueState,amountCents] of [["known",203],["pending",null]] as const){
      const pkg=await f.packages.get(f.pkg.pkg.id);
      await f.packages.execute(pkg.pkg.id,`charge-${valueState}`,{operation:"record_charge",expectedRevision:pkg.pkg.revision,charge:"freight",valueState,amountCents,paymentMethod:amountCents===null?null:"pix",feeBps:amountCents===null?null:100,reason:"Cotação revisada explicitamente"});
      const summary=await readWorkflowFinancialSummary(f.db,"alice");
      expect(summary.packageChargesCents).toBe(amountCents===null?0:205);
      expect(summary.people.reduce((n,p)=>n+p.totalCents,0)).toBe(summary.knownCents);
    }
    const detail=await f.packages.get(f.pkg.pkg.id);
    expect(detail.ownership.freight).toBe(true);
    expect(detail.legacyProjections.find(c=>c.chargeType==="brazil_freight")?.active).toBe(false);
    expect(detail.inPackage).toBe(false);
    expect((await readWorkflowFinancialSummary(f.db,"alice")).finalCents).toBeNull();
    expect((await verifyDatabase(f.client)).logistics.invariants).toBeGreaterThan(0);
    await f.client.execute("DROP TRIGGER logistics_refund_overlap");
    await expect(verifyDatabase(f.client)).rejects.toThrow("Missing logistics trigger");
  }finally{f.client.close();}
});

it("keeps freight principal, missing fee and explicit customs exemption distinct in detail and list", async () => {
  const f = await legacy();
  try {
    const id = f.pkg.pkg.id;
    const record = async (charge: "freight" | "customs", valueState: "known" | "no_charge", amountCents: number | null) => {
      const current = await f.packages.get(id);
      await f.packages.execute(id, `${charge}-${valueState}`, {
        operation: "record_charge", charge, valueState, amountCents, paymentMethod: null, feeBps: null,
        expectedRevision: current.pkg.revision, reason: "Conferência sintética de valores do pacote",
      });
    };
    await record("freight", "known", 7500);
    const missing = packageCostComposition(await f.packages.get(id));
    expect(missing.components.slice(3).map(row => row.cents)).toEqual([7500, null, null]);
    await record("customs", "no_charge", null);
    const detail = await f.packages.get(id);
    const exempt = packageCostComposition(detail);
    expect(exempt.components.slice(3).map(row => row.cents)).toEqual([7500, null, 0]);
    expect(exempt).toMatchObject({ complete: false, knownCents: missing.knownCents });
    expect(detail.pkg.customsPaidAt).toBeNull();
    expect((await listLogisticsPackages(f.db, "alice", {})).rows[0].costSummary)
      .toEqual({ complete: false, knownCents: missing.knownCents, hasKnownCost: true });
    await record("freight", "no_charge", null);
    const freeFreight = await f.packages.get(id);
    expect(packageCostComposition(freeFreight).components.slice(3).map(row => row.cents)).toEqual([0, 0, 0]);
    await f.packages.execute(id, "close-free-freight-content", {
      operation: "close_content", expectedRevision: freeFreight.pkg.revision,
      confirmed: true, reason: "Conferência sintética das unidades",
    });
    await expect(f.packages.execute(id, "dispatch-without-payment", {
      operation: "dispatch", expectedRevision: (await f.packages.get(id)).pkg.revision,
      confirmed: true, reason: "Teste sintético de pré-condição do despacho",
    })).rejects.toMatchObject({ status: 409 });
  } finally { f.client.close(); }
});

const chargeStates = ["pending", "quoted", "paid", "no_charge"] as const;
const packageScenarios = chargeStates.flatMap((freight, freightIndex) =>
  chargeStates.map((customs, customsIndex) => ({ id: `F${freightIndex + 1}R${customsIndex + 1}`, freight, customs })),
);

it.each(packageScenarios)("$id reads the allowed manual freight and customs combination", async ({ freight, customs }) => {
  const f = await legacy();
  try {
    const id = f.pkg.pkg.id;
    const setCharge = async (charge: "freight" | "customs", state: typeof chargeStates[number], cents: number) => {
      const current = await f.packages.get(id);
      const command = state === "paid" ? {
        operation: "pay_charge", charge, amountCents: cents, paymentMethod: "pix",
        feeBps: charge === "freight" ? 100 : 0, confirmed: true,
      } : {
        operation: "record_charge", charge, valueState: state === "quoted" ? "known" : state,
        amountCents: state === "quoted" ? cents : null,
        paymentMethod: state === "quoted" ? "pix" : null,
        feeBps: state === "quoted" && charge === "freight" ? 100 : null,
      };
      await f.packages.execute(id, `scenario-${charge}`, {
        ...command, expectedRevision: current.pkg.revision, reason: "Conferência sintética de cenários V2.2",
      });
    };
    await setCharge("freight", freight, 7500);
    await setCharge("customs", customs, 4500);
    const detail = await f.packages.get(id);
    const composition = packageCostComposition(detail);
    const list = (await listLogisticsPackages(f.db, "alice", {})).rows.find(row => row.pkg.id === id)!;
    const expected = (state: typeof chargeStates[number], amount: number) =>
      state === "pending" ? null : state === "no_charge" ? 0 : amount;
    expect(composition.components.slice(3).map(row => row.cents))
      .toEqual([expected(freight, 7500), expected(freight, 75), expected(customs, 4500)]);
    expect(list.costSummary).toMatchObject({
      complete: freight !== "pending" && customs !== "pending",
      knownCents: composition.knownCents,
    });
    expect(!!detail.pkg.freightPaidAt).toBe(freight === "paid");
    expect(!!detail.pkg.customsPaidAt).toBe(customs === "paid");
    const actions = list.pendingActions.map(action => action.key);
    expect(actions.includes("freight:value")).toBe(freight === "pending");
    expect(actions.includes("freight:payment")).toBe(freight === "quoted");
    expect(actions.includes("customs:value")).toBe(customs === "pending");
    expect(actions.includes("customs:payment")).toBe(customs === "quoted");
  } finally { f.client.close(); }
}, 30000);

it.each(["sent","received"] as const)("confirms %s legacy content with unknown dates without inventing dispatch or payment",async stage=>{
  const f=await legacy(stage);try{
    const before=await f.db.select().from(s.purchaseCostCharges).all();
    expect(f.pkg.pkg.dispatchedAt).toBeNull();expect(f.pkg.pkg.receivedAt).toBeNull();
    await f.packages.execute(f.pkg.pkg.id,"confirm-content",{operation:"confirm_legacy_content",expectedRevision:f.pkg.pkg.revision,reason:"Conteúdo conferido na data atual",confirmed:true});
    const after=await f.packages.get(f.pkg.pkg.id);
    expect(after.pkg.stage).toBe(stage);expect(after.pkg.contentClosedAt).toBeInstanceOf(Date);
    expect(after.pkg.dispatchedAt).toBeNull();expect(after.pkg.receivedAt).toBeNull();expect(after.pkg.freightPaidAt).toBeNull();
    expect(await f.db.select().from(s.purchaseCostCharges).all()).toEqual(before);
    expect(after.inPackage).toBe(false);
    expect((await verifyDatabase(f.client)).status).toBe("ok");
  }finally{f.client.close();}
});

it("records a confirmed one-step logistics regression without changing costs or payments",async()=>{
  const f=await legacy("sent");try{
    const packageId=f.pkg.pkg.id;
    const detail=await f.packages.get(packageId);
    const chargesBefore=await f.db.select().from(s.purchaseCostCharges).all();
    const summaryBefore=await readWorkflowFinancialSummary(f.db,"alice");
    await f.packages.execute(packageId,"regress-to-preparing",{
      operation:"regress_stage",targetStage:"preparing",expectedRevision:detail.pkg.revision,
      reason:"Correção logística confirmada",confirmed:true,regressionConfirmed:true,
    });

    const after=await f.packages.get(packageId);
    const event=await f.db.select().from(s.logisticsEvents).where(and(eq(s.logisticsEvents.resourceId,packageId),eq(s.logisticsEvents.action,"regress_stage"))).get();
    const list=await listLogisticsPackages(f.db,"alice",{filter:"all"});
    expect(after.pkg.stage).toBe("preparing");
    expect(after.pkg.dispatchedAt).toBeNull();
    expect(after.pkg.receivedAt).toBeNull();
    expect(event).toMatchObject({
      reason:"Correção logística confirmada",actorId:"alice",
      before:expect.objectContaining({stage:"sent"}),
      after:expect.objectContaining({stage:"preparing",command:expect.objectContaining({regressionConfirmed:true})}),
    });
    expect(list.rows[0].pkg.id).toBe(packageId);
    expect(list.rows[0].lastActivityAt?.toISOString()).toBe(event?.createdAt?.toISOString());
    expect(await f.db.select().from(s.purchaseCostCharges).all()).toEqual(chargesBefore);
    expect(await readWorkflowFinancialSummary(f.db,"alice")).toEqual(summaryBefore);
  }finally{f.client.close();}
});

it("rejects unconfirmed and non-adjacent regressions without writing movement",async()=>{
  const f=await legacy("sent");try{
    const before=await f.packages.get(f.pkg.pkg.id);
    await expect(f.packages.execute(before.pkg.id,"regress-without-confirmation",{
      operation:"regress_stage",targetStage:"preparing",expectedRevision:before.pkg.revision,
      reason:"Regressão sem confirmação",confirmed:true,regressionConfirmed:false,
    })).rejects.toThrow();
    await expect(f.packages.execute(before.pkg.id,"regress-wrong-direction",{
      operation:"regress_stage",targetStage:"received",expectedRevision:before.pkg.revision,
      reason:"Pular etapa logística",confirmed:true,regressionConfirmed:true,
    })).rejects.toMatchObject({status:409});

    const after=await f.packages.get(before.pkg.id);
    const regressions=await f.db.select().from(s.logisticsEvents).where(and(eq(s.logisticsEvents.resourceId,before.pkg.id),eq(s.logisticsEvents.action,"regress_stage"))).all();
    expect(after.pkg.stage).toBe("sent");
    expect(after.pkg.revision).toBe(before.pkg.revision);
    expect(regressions).toHaveLength(0);
  }finally{f.client.close();}
});

it("keeps A caminho blocked until freight payment even after content confirmation",async()=>{
  const f=await legacy();try{
    let detail=await f.packages.get(f.pkg.pkg.id);
    await f.packages.execute(detail.pkg.id,"confirm-content-before-dispatch",{
      operation:"confirm_legacy_content",expectedRevision:detail.pkg.revision,
      reason:"Conteúdo legado conferido",confirmed:true,
    });
    detail=await f.packages.get(detail.pkg.id);
    expect(detail.pkg.contentClosedAt).toBeInstanceOf(Date);
    expect(detail.inPackage).toBe(false);
    await expect(f.packages.execute(detail.pkg.id,"dispatch-before-freight-payment",{
      operation:"dispatch",expectedRevision:detail.pkg.revision,
      reason:"Tentativa sem frete pago",confirmed:true,
    })).rejects.toMatchObject({status:409});

    const after=await f.packages.get(detail.pkg.id);
    const dispatches=await f.db.select().from(s.logisticsEvents).where(and(eq(s.logisticsEvents.resourceId,detail.pkg.id),eq(s.logisticsEvents.action,"dispatch"))).all();
    expect(after.pkg.stage).toBe("preparing");
    expect(after.pkg.dispatchedAt).toBeNull();
    expect(after.pkg.freightPaidAt).toBeNull();
    expect(dispatches).toHaveLength(0);
  }finally{f.client.close();}
});

it("pages package candidates and package summaries without workspace reservations in each response",async()=>{
  const f=await legacy();try{
    await f.db.insert(s.logisticsPackages).values(Array.from({length:105},(_,i)=>({id:`qa-package-${String(i).padStart(3,"0")}`,workspaceId:"workspace",accountId:f.accountId,name:`Pacote QA ${i}`,reviewState:"confirmed" as const,createdAt:new Date()}))).run();
    const first=await listLogisticsPackages(f.db,"alice",{page:0,filter:"preparing"});
    const second=await listLogisticsPackages(f.db,"alice",{page:1,filter:"preparing"});
    expect(first.rows).toHaveLength(20);expect(second.rows).toHaveLength(20);expect(first.pagination.total).toBe(106);
    expect(new Set([...first.rows,...second.rows].map(r=>r.pkg.id)).size).toBe(40);
    const options=await f.warehouse.list(warehouseQuerySchema.parse({pageSize:1}));
    expect(options.packageOptions.hasMore).toBe(true);expect(options.packages.length).toBeLessThanOrEqual(101);
    const later=await f.warehouse.list(warehouseQuerySchema.parse({pageSize:1,packagePage:1}));
    expect(later.packageOptions.hasMore).toBe(false);
    expect(later.rows[0].costItemId).toBe(options.rows[0].costItemId);
    const empty=await f.warehouse.list(warehouseQuerySchema.parse({search:"does-not-exist"}));
    expect(empty.rows).toEqual([]);expect(empty.reservations).toEqual([]);expect(empty.pagination.total).toBe(0);
    await expect(listLogisticsPackages(f.db,"outsider",{page:0,filter:"preparing"})).rejects.toMatchObject({status:403});
    await f.db.update(s.logisticsPackages).set({name:"Renamed"}).where(eq(s.logisticsPackages.id,first.rows[0].pkg.id));
    expect((await listLogisticsPackages(f.db,"alice",{page:0,filter:"preparing"})).rows.map(r=>r.pkg.id)).toEqual(first.rows.map(r=>r.pkg.id));
  }finally{f.client.close();}
});

it("derives package pendencies from executable commands and sorts cost/payment movement",async()=>{
  const f=await legacy();
  try{
    const packageId=f.pkg.pkg.id,costItemId=f.pkg.reservations[0].costItemId;
    const originalCost=await f.db.select().from(s.purchaseItemCosts).where(eq(s.purchaseItemCosts.id,costItemId)).get();
    expect(originalCost).not.toBeNull();
    const laterLogistics=new Date("2099-01-01T12:00:00.000Z");
    await f.db.insert(s.logisticsPackages).values({id:"qa-package-stage-only",workspaceId:"workspace",accountId:f.accountId,name:"Pacote só em montagem",reviewState:"confirmed",stage:"preparing",createdAt:new Date("2020-01-01T12:00:00.000Z")}).run();
    await f.db.insert(s.logisticsEvents).values({id:"qa-package-stage-only-event",workspaceId:"workspace",resourceId:"qa-package-stage-only",action:"note",reason:"Movimento sintético de teste",before:null,after:null,actorId:"alice",createdAt:laterLogistics}).run();

    const initial=await listLogisticsPackages(f.db,"alice",{filter:"all"});
    expect(initial.counts).toMatchObject({all:2,pending:1,preparing:2});
    expect(initial.rows[0].pkg.id).toBe("qa-package-stage-only");
    expect(initial.rows.find(row=>row.pkg.id==="qa-package-stage-only")?.pendingActions).toEqual([]);
    expect(initial.rows.find(row=>row.pkg.id===packageId)?.pendingActions.length).toBeGreaterThan(0);
    expect((await listLogisticsPackages(f.db,"alice",{filter:"pending"})).rows.map(row=>row.pkg.id)).toEqual([packageId]);
    expect((await listLogisticsPackages(f.db,"alice",{filter:"all",pendingOnly:"true"})).rows.map(row=>row.pkg.id)).toEqual([packageId]);
    expect((await listLogisticsPackages(f.db,"alice",{search:"só em montagem"})).rows.map(row=>row.pkg.id)).toEqual(["qa-package-stage-only"]);

    const cost=await f.db.select().from(s.purchaseItemCosts).where(eq(s.purchaseItemCosts.id,costItemId)).get();
    const tracking=cost&&await f.db.select().from(s.purchaseCostTrackings).where(eq(s.purchaseCostTrackings.id,cost.trackingId)).get();
    expect(cost).not.toBeNull();expect(tracking).not.toBeNull();
    const costs=packageCostServices(f.db,"alice");
    await costs.saveItemCosts(tracking!.id,{
      expectedRevision:tracking!.revision,itemId:costItemId,
      effectivePriceState:cost!.effectivePriceState,effectivePriceUnitCents:(cost!.effectivePriceUnitCents??0)+1,
      chinaFreightState:cost!.chinaFreightState,chinaFreightUnitCents:cost!.chinaFreightUnitCents,confirmPaymentReset:true,
    });
    const costActivity=await f.db.select().from(s.logisticsEvents).where(and(eq(s.logisticsEvents.resourceId,packageId),eq(s.logisticsEvents.action,"cost_item_updated"))).get();
    expect(costActivity?.createdAt).toBeInstanceOf(Date);

    const productCharge=await f.db.select().from(s.purchaseCostCharges).where(and(eq(s.purchaseCostCharges.orderId,cost!.orderId),eq(s.purchaseCostCharges.chargeType,"products"))).get();
    expect(productCharge).not.toBeNull();
    const paymentMovement=new Date("2100-01-01T12:00:00.000Z");
    await f.db.update(s.purchaseCostCharges).set({updatedAt:paymentMovement}).where(eq(s.purchaseCostCharges.id,productCharge!.id));
    const after=await listLogisticsPackages(f.db,"alice",{filter:"all"});
    expect(after.rows[0].pkg.id).toBe(packageId);
    expect(after.rows[0].lastActivityAt?.toISOString()).toBe(paymentMovement.toISOString());
    expect(after.rows[0].pendingActions.map(action=>action.key)).toContain(`products-payment:${cost!.orderId}`);
  }finally{f.client.close();}
});

it("keeps package list and detail unit counts aligned for active, partially released, and released reservations",async()=>{
  const f=await legacy();
  try{
    const packageId=f.pkg.pkg.id;
    const packages=logisticsPackageServices(f.db,"alice");
    await f.db.insert(s.logisticsPackages).values(Array.from({length:20},(_,i)=>({
      id:`!qa-package-${String(i).padStart(3,"0")}`,
      workspaceId:"workspace",
      name:`Pacote de paginação ${i}`,
      reviewState:"confirmed" as const,
      createdAt:new Date(),
    }))).run();

    const financialState=async()=>({
      summary:await readWorkflowFinancialSummary(f.db,"alice"),
      purchases:await f.db.select().from(s.purchases).all(),
      purchaseItems:await f.db.select().from(s.purchaseItems).all(),
      purchaseParticipants:await f.db.select().from(s.purchaseItemParticipants).all(),
      trackings:await f.db.select().from(s.purchaseCostTrackings).all(),
      itemCosts:await f.db.select().from(s.purchaseItemCosts).all(),
      costParticipants:await f.db.select().from(s.purchaseCostParticipants).all(),
      charges:await f.db.select().from(s.purchaseCostCharges).all(),
      refunds:await f.db.select().from(s.purchaseCostRefunds).all(),
      refundParticipants:await f.db.select().from(s.purchaseCostRefundParticipants).all(),
      refundEvents:await f.db.select().from(s.purchaseCostRefundEvents).all(),
    });
    const before=await financialState();
    const detailBefore=await packages.get(packageId);
    expect(detailBefore.unitCount).toBe(2);
    expect(detailBefore.reservations).toHaveLength(2);

    const packagePage=await listLogisticsPackages(f.db,"alice",{filter:"preparing",search:detailBefore.pkg.name});
    expect(packagePage.rows).toHaveLength(1);
    expect(packagePage.rows[0].unitCount).toBe(detailBefore.unitCount);

    const releasedReservation=detailBefore.reservations[0];
    await f.warehouse.execute("workspace","release-one-unit",{
      operation:"release",packageId,expectedRevision:detailBefore.pkg.revision,
      reservationIds:[releasedReservation.id],reason:"Retirada parcial sintética",
    });
    const partialDetail=await packages.get(packageId);
    const partialList=await listLogisticsPackages(f.db,"alice",{filter:"preparing",search:detailBefore.pkg.name});
    expect(partialDetail.unitCount).toBe(1);
    expect(partialDetail.reservations).toHaveLength(1);
    expect(partialList.rows.find(row=>row.pkg.id===packageId)?.unitCount).toBe(1);
    expect((await f.db.select().from(s.logisticsReservations).where(eq(s.logisticsReservations.id,releasedReservation.id)).get())?.releasedAt).toBeInstanceOf(Date);

    await f.warehouse.execute("workspace","release-remaining-units",{
      operation:"release",packageId,expectedRevision:partialDetail.pkg.revision,
      reservationIds:partialDetail.reservations.map(row=>row.id),reason:"Retirada integral sintética",
    });
    const releasedDetail=await packages.get(packageId);
    const releasedList=await listLogisticsPackages(f.db,"alice",{filter:"preparing",search:detailBefore.pkg.name});
    expect(releasedDetail.unitCount).toBe(0);
    expect(releasedDetail.reservations).toHaveLength(0);
    expect(releasedList.rows.find(row=>row.pkg.id===packageId)?.unitCount).toBe(0);
    expect((await f.db.select().from(s.logisticsReservations).where(eq(s.logisticsReservations.packageId,packageId)).all()).every(row=>row.releasedAt instanceof Date)).toBe(true);
    expect(await financialState()).toEqual(before);
  }finally{f.client.close();}
});

it("rejects unsafe consolidated money before losing precision",()=>{
  expect(addWorkflowMoney(Number.MAX_SAFE_INTEGER-1,1)).toBe(Number.MAX_SAFE_INTEGER);
  expect(()=>addWorkflowMoney(Number.MAX_SAFE_INTEGER,1)).toThrow();
  expect(()=>addWorkflowMoney(1.5,0)).toThrow();
});

it("filters unit stages in SQL and pages beyond ten thousand positions before enrichment",async()=>{
  const f=await legacy();try{
    const q=(status:string)=>warehouseQuerySchema.parse({status});
    expect((await f.warehouse.list(q("warehouse"))).pagination.total).toBe(1);
    expect((await f.warehouse.list(q("available"))).pagination.total).toBe(0);
    expect((await f.warehouse.list(q("package"))).pagination.total).toBe(0);
    expect((await f.warehouse.list(q("awaiting"))).pagination.total).toBe(0);
    expect((await f.warehouse.list(q("sent"))).pagination.total).toBe(0);
    expect((await f.warehouse.list(q("received"))).pagination.total).toBe(0);
    const row=(await f.warehouse.list()).rows[0];
    // Synthetic scale fixture: clone only explicit QA rows, with independent IDs.
    for(const [table,source] of [["purchase_items",row.cost.purchaseItemId!],["purchase_item_costs",row.costItemId]] as const){
      const columns=(await f.client.execute(`PRAGMA table_info(${table})`)).rows.map(c=>String(c.name));
      const fields=columns.map(c=>c==="id"?`'scale-${table}-'||n.x`:table==="purchase_item_costs" && c==="purchase_item_id"?`'scale-purchase_items-'||n.x`:`original."${c}"`);
      await f.client.execute({sql:`WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<10001) INSERT INTO ${table} (${columns.map(c=>`"${c}"`).join(",")}) SELECT ${fields.join(",")} FROM n CROSS JOIN ${table} original WHERE original.id=?`,args:[source]});
    }
    const page=await warehousePage(f.db,"workspace",warehouseQuerySchema.parse({page:500,pageSize:20}));
    expect(page.total).toBe(10002);expect(page.ids).toHaveLength(2);
    expect((await warehousePage(f.db,"other",warehouseQuerySchema.parse({}))).total).toBe(0);
    const onlyReview=await warehousePage(f.db,"workspace",q("review"));expect(onlyReview.total).toBe(0);
  }finally{f.client.close();}
});

it("keeps the financial read on one snapshot while an independent process replaces a legacy charge",async()=>{
  const target=`file:./data/orders-transition-race-${randomUUID()}.sqlite`,f=await legacy("preparing",target);
  try{
    await f.client.execute("PRAGMA journal_mode=WAL");
    const before=await readWorkflowFinancialSummary(f.db,"alice");
    let written=false;
    const intercepted=new Proxy(f.db,{get(db,key){
      if(key!=="$client")return Reflect.get(db,key);
      return new Proxy(f.client,{get(client,method){
        if(method!=="transaction")return Reflect.get(client,method);
        return async (...args:Parameters<typeof client.transaction>)=>{
          const transaction=await client.transaction(...args),execute=transaction.execute.bind(transaction);
          transaction.execute=async statement=>{
            const result=await execute(statement),query=typeof statement==="string"?statement:statement.sql;
            if(!written && query.includes('from "logistics_packages"')){
              written=true;
              const writer=await promisify(execFile)(process.execPath,["--import","tsx","tests/integration/warehouse-concurrent-worker.ts"],{env:{...process.env,TURSO_AUTH_TOKEN:"",LOTI_WAREHOUSE_TEST_DATABASE:target,LOTI_WAREHOUSE_TEST_KEY:"snapshot-writer",LOTI_WAREHOUSE_TEST_PACKAGE:f.pkg.pkg.id,LOTI_WAREHOUSE_TEST_COMMAND:JSON.stringify({operation:"record_charge",expectedRevision:f.pkg.pkg.revision,charge:"freight",valueState:"known",amountCents:203,paymentMethod:"pix",feeBps:100,reason:"Concurrent synthetic charge"})},windowsHide:true,timeout:30000});
              expect(JSON.parse(writer.stdout),writer.stdout).toMatchObject({ok:true});
            }
            return result;
          };
          return transaction;
        };
      }});
    }});
    const during=await readWorkflowFinancialSummary(intercepted,"alice");
    expect(written).toBe(true);expect(during).toEqual(before);
    expect((await readWorkflowFinancialSummary(f.db,"alice")).packageChargesCents).toBe(205);
  }finally{f.client.close();}
},60000);
