import { existsSync, writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { freightReviewEnvironment, freightReviewPassword } from "./freight-review-environment";

const flag = process.argv.indexOf("--database");
const target = freightReviewEnvironment(flag < 0 ? undefined : process.argv[flag + 1]);
if (existsSync(target.path) || existsSync(`${target.path}.scenario.json`)) throw new Error("Choose a fresh reconciliation fixture.");

const { migrate } = await import("drizzle-orm/libsql/migrator");
const { openDatabase } = await import("../src/lib/db/connection");
const { createMember } = await import("./operator");
const s = await import("../src/lib/db/schema");
const { createServices } = await import("../src/lib/domain/services");
const { packageCostServices } = await import("../src/lib/domain/package-cost-services");
const { hubbuyBalanceServices } = await import("../src/lib/domain/hubbuy-balance-services");
const { hubbuyTopupServices } = await import("../src/lib/domain/hubbuy-topup-services");
const { warehouseServices, warehouseQuerySchema } = await import("../src/lib/domain/warehouse-services");
const { logisticsPackageServices } = await import("../src/lib/domain/logistics-package-services");
const { packageFreightServices } = await import("../src/lib/domain/package-freight-services");
const { packageSettlementServices } = await import("../src/lib/domain/package-settlement-services");
const { verifyDatabase } = await import("./database-verification");
const { db, client } = openDatabase(target.url);

try {
  await migrate(db, { migrationsFolder: "./drizzle" });
  const members = [];
  for (const name of ["organizer", "alice", "bob", "outsider"]) {
    members.push(await createMember(db, { name, email: `${name}@reconciliation.loti.test`, password: freightReviewPassword }));
  }
  const [organizer, alice, bob, outsider] = members;
  const workspace = (await db.select().from(s.workspaces).where(eq(s.workspaces.kind, "shared")))[0];
  await db.delete(s.workspaceMembers).where(eq(s.workspaceMembers.userId, outsider.id));
  const reason = "Conciliação de pacote sintético";
  const occurredAt = "2026-12-01T15:00:00Z";
  async function seedPackage(key: string, customsState: string) {
    const services = createServices(db, organizer.id);
    const purchase = await services.savePurchase({ name: "Conciliação QA " + key });
    const products = [
      { name: "Item de A", quantity: 1, price: 1000, china: 800, people: [alice.id] },
      { name: "Item compartilhado", quantity: 2, price: 2000, china: 500, people: [organizer.id, bob.id] },
    ];
    for (const product of products) {
      await services.saveManualItem({
        name: product.name, url: `https://synthetic.invalid/${product.quantity}`, quantity: product.quantity,
        unitPriceCents: product.price, sharingMode: "equal", participants: product.people.map(personId => ({ personId })),
      });
    }
    await services.finalizePurchase(purchase.id, true);
    const tracking = (await db.select().from(s.purchaseCostTrackings).where(eq(s.purchaseCostTrackings.purchaseId, purchase.id)))[0];
    const costs = packageCostServices(db, organizer.id, undefined, workspace.id);
    let details = await costs.getTracking(tracking.id);
    for (const [index, item] of details.items.entries()) {
      const product = products[index];
      details = await costs.saveItemCosts(tracking.id, {
        expectedRevision: details.tracking.revision, itemId: item.id, effectivePriceState: "known", effectivePriceUnitCents: product.price,
        chinaFreightState: "known", chinaFreightUnitCents: product.china,
      });
    }
    details = await costs.saveCharge(tracking.id, details.productsCharge!.id, { expectedRevision: details.tracking.revision, chargeType: "products", paymentMethod: "pix" });
    await costs.markChargePaid(tracking.id, details.productsCharge!.id, { expectedRevision: details.tracking.revision });
    const account = await hubbuyBalanceServices(db, organizer.id, workspace.id).createAccount({
      workspaceId: workspace.id, idempotencyKey: key + "-reconciliation-account", label: "Saldo sintético", confirmZeroBalance: true,
    });
    const warehouse = warehouseServices(db, organizer.id);
    const rows = (await warehouse.list(warehouseQuerySchema.parse({ pageSize: 100 }))).rows.filter(row => details.items.some(item => item.id === row.costItemId));
    for (const row of rows) {
      await warehouse.execute(workspace.id, `receive:${row.costItemId}`, {
        operation: "receive", costItemId: row.costItemId, expectedRevision: row.revision, accountId: account.accountId,
        units: Array.from({ length: row.quantity }, (_, index) => index), reason,
      });
    }
    const stock = await warehouse.list(warehouseQuerySchema.parse({ pageSize: 100 }));
    const reserved = await warehouse.execute(workspace.id, key + "-reconciliation-package", {
      operation: "reserve", accountId: account.accountId, name: key === "http" ? "Pacote Conciliação QA" : "Cenário " + key, reason,
      selection: stock.rows.filter(row => rows.some(item => item.costItemId === row.costItemId)).map(row => ({ costItemId: row.costItemId, expectedRevision: row.revision, units: row.availableUnits })),
    });
    const logistics = logisticsPackageServices(db, organizer.id);
    const pkg = await logistics.get(reserved.id);
    await logistics.execute(reserved.id, key + "-reconciliation-close-content", {
      operation: "close_content", expectedRevision: pkg.pkg.revision, reason, confirmed: true,
    });
    if (customsState !== "R1") {
      const closed = await logistics.get(reserved.id);
      const charge = "customs";
      const expectedRevision = closed.pkg.revision;
      await logistics.execute(reserved.id, key + "-customs", customsState === "R3"
        ? { operation: "pay_charge", charge, amountCents: 4500, feeBps: 0, paymentMethod: "pix", confirmed: true, expectedRevision, reason }
        : { operation: "record_charge", charge, valueState: customsState === "R4" ? "no_charge" : "known", amountCents: customsState === "R4" ? null : 4500,
            feeBps: null, paymentMethod: null, expectedRevision, reason });
    }
    const topup = await hubbuyTopupServices(db, organizer.id, workspace.id).record(account.accountId, {
      expectedRevision: 0, idempotencyKey: key + "-reconciliation-topup", occurredAt, reason, method: "pix", cnyMinor: 15000,
      receipt: { mode: "principal_and_fee", principalBrlCents: 7500, feeBrlCents: 75 },
      fee: { mode: "percentage", bps: 100 }, funders: [{ personId: organizer.id, cnyMinor: 15000, principalBrlCents: 7500, feeBrlCents: 75 }],
      externalReference: key + "-reconciliation-topup", confirmedNoReference: false, confirmedReceived: true,
    });
    return { packageId: reserved.id, accountId: account.accountId, topupId: topup.topupId };
  }
  const matrix = process.argv.includes("--overview-matrix");
  const scenarioCodes = ["F1", "F2", "F3", "F4"].flatMap(freight => ["R1", "R2", "R3", "R4"].map(customs => freight + customs))
    .concat(["F5", "A0", "A1", "A2", "E1", "E2"]);
  const cases: Record<string, string> = {};
  const logistics = logisticsPackageServices(db, organizer.id);
  const freight = packageFreightServices(db, organizer.id, workspace.id);
  const settlement = packageSettlementServices(db, organizer.id, workspace.id);
  for (const code of matrix ? scenarioCodes : []) {
    const isPaid = code.startsWith("F3") || /^[AE]/.test(code);
    const customsState = /^F[1-4]R/.test(code) ? code.slice(2) : code.startsWith("E") ? "R3" : "R2";
    const { packageId, topupId } = await seedPackage(code, customsState);
    cases[code] = packageId;
    if (code.startsWith("F2") || code.startsWith("F4") || code === "F5") {
      const noCharge = code.startsWith("F4");
      await logistics.execute(packageId, code + "-quote", {
        operation: "record_charge", charge: "freight", valueState: noCharge ? "no_charge" : "known",
        amountCents: noCharge ? null : 7500, paymentMethod: noCharge ? null : "pix",
        feeBps: noCharge || code === "F5" ? null : 100,
        expectedRevision: (await logistics.get(packageId)).pkg.revision, reason,
      });
    }
    if (!isPaid) continue;
    const before = await freight.get(packageId);
    const observed = { occurredAt, reason };
    await freight.confirm(packageId, {
      ...observed, expectedRevision: before.pkg.revision, expectedAccountRevision: before.account!.account.revision,
      contentHash: before.content.hash, idempotencyKey: code + "-payment",
      nativeCurrency: "CNY", nativeMinor: 15000, balance: [{ personId: organizer.id, cnyMinor: 15000 }],
      external: [], topupFees: [{ topupId, amountBrlCents: 75 }], externalReference: code + "-payment",
      confirmedCrossFunding: true, confirmedObservedPayment: true, confirmedNoReference: false, replacesPaymentId: null, legacy: null,
    });
    if (code === "A0") continue;
    const current = await freight.get(packageId);
    await settlement.confirm(packageId, {
      ...observed, expectedRevision: current.pkg.revision, expectedSettlementSequence: 0, idempotencyKey: code + "-settlement",
      contentHash: current.content.hash, policy: { mode: "direct" }, confirmedRevisionWithReceipts: false,
      pair: { fromCnyMinor: 15000, toBrlCents: 7500, date: occurredAt, reason, topupId },
    });
    const settled = await settlement.get(packageId);
    const debtors = code === "A1" ? [alice.id] : ["A2", "E1", "E2"].includes(code) ? [alice.id, bob.id] : [];
    for (const debtorId of debtors) {
      const claims = settled.claims.filter(row => row.current && row.debtorId === debtorId);
      await settlement.recordReceipt(packageId, {
        ...observed, expectedRevision: (await logistics.get(packageId)).pkg.revision, versionId: settled.latest!.id,
        idempotencyKey: code + "-receipt-" + debtorId, debtorId, creditorId: organizer.id,
        amountBrlCents: 2525, allocations: claims.map(row => ({ claimId: row.id, amountBrlCents: row.outstandingMinor })),
        confirmedExcess: false, returnsReceiptId: null, externalReference: null,
      });
    }
    if (code === "E2") await logistics.execute(packageId, code + "-close", {
      operation: "close_financial", expectedRevision: (await logistics.get(packageId)).pkg.revision, reason, confirmed: true,
    });
  }
  const standard = matrix ? { cases } : await seedPackage("http", "R2");
  const check = await verifyDatabase(client);
  writeFileSync(`${target.path}.scenario.json`, JSON.stringify({
    scenarioId: "freight-review-v1", case: matrix ? "package-overview-matrix" : "package-reconciliation", state: "complete", databasePath: target.path,
    workspaceId: workspace.id, ...standard, organizerId: organizer.id, aliceId: alice.id, bobId: bob.id, occurredAt, check,
  }, null, 2));
  console.log(matrix ? "Synthetic overview matrix ready." : "Synthetic package reconciliation fixture ready.");
} finally {
  client.close();
}
