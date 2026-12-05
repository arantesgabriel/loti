import { readFileSync } from "node:fs";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { openDatabase } from "../../src/lib/db/connection";
import { freightReviewPassword } from "../../scripts/freight-review-environment";
import type { readPackageReconciliation } from "../../src/lib/domain/logistics-package-reconciliation";

const fixturePath = process.env.PACKAGE_RECONCILIATION_FIXTURE;
type Reading = Awaited<ReturnType<typeof readPackageReconciliation>>;
const tables = [
  "logistics_packages", "logistics_manifests", "logistics_events", "logistics_commands",
  "package_freight_payments", "package_freight_heads", "package_freight_sources", "package_freight_allocations",
  "package_settlement_versions", "package_settlement_claims", "package_settlement_receipts",
  "package_settlement_receipt_allocations", "package_settlement_receipt_reversals",
  "financial_operations", "financial_operation_results", "hubbuy_accounts",
  "hubbuy_balance_entries", "hubbuy_balance_consumptions", "topup_fee_allocations",
];

test("authenticated previews are read-only and package costs reconcile before and after repayments", async ({ playwright, baseURL }) => {
  test.skip(!fixturePath, "Requires a fresh isolated package reconciliation fixture.");
  if (!/^data\/freight-review-[a-z0-9-]+\.sqlite\.scenario\.json$/i.test(fixturePath!)) throw new Error("Invalid fixture path.");
  const fixture = JSON.parse(readFileSync(fixturePath!, "utf-8"));
  expect(fixture.case).toBe("package-reconciliation");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseURL!).hostname)) {
    throw new Error("The HTTP snapshot test must use the local server attached to its disposable database.");
  }
  const { client } = openDatabase(`file:${fixturePath!.slice(0, -".scenario.json".length)}`);
  const origin = new URL(baseURL!).origin;
  const headers = { origin };
  const user = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { ...headers, "X-Forwarded-For": "203.0.113.94" } });
  const outsider = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { ...headers, "X-Forwarded-For": "203.0.113.95" } });
  const endpoint = `/api/logistics/packages/${fixture.packageId}/finance`;
  const query = `workspaceId=${fixture.workspaceId}`;
  const common = (idempotencyKey: string) => ({ idempotencyKey, occurredAt: fixture.occurredAt, reason: "Teste de conciliação sintético" });
  async function login(request: APIRequestContext, name: string) {
    const response = await request.post("/api/auth/sign-in/email", {
      data: { email: `${name}@reconciliation.loti.test`, password: freightReviewPassword },
    });
    expect(response.status()).toBe(200);
  }
  const snapshot = async () => (await Promise.all(tables.map(table => client.execute(`SELECT * FROM "${table}"`))))
    .map(result => result.rows.map(row => JSON.stringify(row)).sort());
  const finance = async () => {
    const response = await user.get(`${endpoint}?${query}`);
    expect(response.status()).toBe(200);
    return (await response.json()).data;
  };
  const read = async (): Promise<Reading> => {
    const response = await user.get(`${endpoint}?${query}&view=reconciliation`);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    return (await response.json()).data;
  };
  async function post(operation: string, command: object, status = 200, request = user) {
    const response = await request.post(endpoint, { data: { workspaceId: fixture.workspaceId, operation, command } });
    const body = await response.json();
    expect(response.status(), JSON.stringify(body)).toBe(status);
    return body;
  }
  const pending = (reading: Reading) => reading.settlement?.claims
    .filter(claim => claim.current && claim.creditorId === fixture.organizerId && claim.currency === "BRL")
    .reduce((total, claim) => total + claim.outstandingMinor, 0);
  try {
    await login(user, "organizer");
    await login(outsider, "outsider");
    expect((await outsider.get(`${endpoint}?${query}&view=reconciliation`)).status()).toBe(403);
    let state = await finance();
    const payment = {
      ...common("http-preview-freight"), expectedRevision: state.freight.pkg.revision,
      expectedAccountRevision: state.freight.account.account.revision, contentHash: state.freight.content.hash,
      nativeCurrency: "CNY", nativeMinor: 15000, balance: [{ personId: fixture.organizerId, cnyMinor: 15000 }],
      external: [], topupFees: [{ topupId: fixture.topupId, amountBrlCents: 75 }],
      confirmedCrossFunding: true, confirmedObservedPayment: true, externalReference: "http-package-freight",
      confirmedNoReference: false, replacesPaymentId: null, legacy: null,
    };
    let before = await snapshot();
    expect((await post("freight.preview", payment)).data).toMatchObject({
      paymentId: null, operationId: null, historicalCostBrlCents: 7575, balanceAfterCnyMinor: 0,
    });
    expect(await post("freight.preview", { ...payment, expectedRevision: 0 }, 409)).toHaveProperty("code", "FREIGHT_REVISION_CONFLICT");
    expect(await post("freight.preview", payment, 403, outsider)).toHaveProperty("error");
    expect(await snapshot()).toEqual(before);
    const confirmed = (await post("freight.confirm", payment)).data;
    expect((await post("freight.confirm", payment)).data).toMatchObject({ paymentId: confirmed.paymentId, replayed: true });

    state = await finance();
    const issue = {
      ...common("http-settlement"), expectedRevision: state.freight.pkg.revision, contentHash: state.freight.content.hash,
      expectedSettlementSequence: 0, policy: { mode: "direct" }, confirmedRevisionWithReceipts: false,
      pair: { fromCnyMinor: 15000, toBrlCents: 7500, date: fixture.occurredAt, reason: "Referência Pix da fixture", topupId: fixture.topupId },
    };
    await post("settlement.confirm", issue);
    const initial = await read();
    expect(initial.complete).toBe(true);
    expect(initial.knownCents).toBe(18943);
    expect(initial.attributedKnownCents).toBe(18943);
    expect(initial.outstandingFreight).toEqual([{ currency: "BRL", amountMinor: 5050 }]);
    expect(initial.items.map(row => [row.identity?.name, row.averageUnitKnownCents])).toEqual(expect.arrayContaining([
      ["Item de A", 5843], ["Item compartilhado", 6550],
    ]));
    expect(initial.components.map(row => row.cents)).toEqual([5000, 68, 1800, 7500, 75, 4500]);
    expect(initial.items.reduce((sum, item) => sum + item.knownCents, 0)).toBe(18943);
    expect(initial.items.flatMap(item => item.units).reduce((sum, unit) => sum + unit.knownCents, 0)).toBe(18943);
    for (const unit of initial.items.flatMap(item => item.units)) {
      expect(unit.components.filter(row => ["freight", "fee", "customs"].includes(row.key)))
        .toEqual([{ key: "freight", knownCents: 2500 }, { key: "fee", knownCents: 25 }, { key: "customs", knownCents: 1500 }]);
    }
    expect(Object.fromEntries(initial.people.map(row => [row.personId, row.knownCents]))).toEqual({
      [fixture.organizerId]: 6550, [fixture.aliceId]: 5843, [fixture.bobId]: 6550,
    });
    expect(initial.components.find(row => row.key === "customs")?.paymentState).toBe("pending");
    expect(initial.freightFunding?.historicalCents).toBe(7575);
    expect(pending(initial)).toBe(5050);
    const receipts = initial.people.find(row => row.personId === fixture.aliceId)!.currentFreightClaims;
    const receipt = (await post("receipt.record", {
      ...common("http-receipt-alice"), expectedRevision: initial.revision, versionId: initial.settlement!.latest!.id,
      debtorId: fixture.aliceId, creditorId: fixture.organizerId, amountBrlCents: 2525,
      allocations: receipts.map(row => ({ claimId: row.id, amountBrlCents: row.outstandingMinor })),
      confirmedExcess: false, returnsReceiptId: null, externalReference: "http-alice-receipt",
    })).data;
    const after = await read();
    expect(pending(after)).toBe(2525);
    expect(after.attributedKnownCents).toBe(initial.attributedKnownCents);
    expect(after.outstandingFreight).toEqual([{ currency: "BRL", amountMinor: 2525 }]);
    expect(after.knownCents).toBe(initial.knownCents);
    expect(after.freightFunding).toEqual(initial.freightFunding);
    expect(after.allocations).toEqual(initial.allocations);
    expect(after.settlement?.scope).toBe("international_freight");
    expect(after.settlement?.claims.flatMap(row => row.receipts)).toContainEqual(expect.objectContaining({ id: receipt.receiptId, reversed: false }));
    const event = after.history.events.find(row => row.code === "record_charge");
    expect(event).toMatchObject({ recordedAt: expect.any(String), reason: expect.any(String), manifestId: expect.any(String), packageRevision: expect.any(Number) });
    expect(after.history.freightOperations).toContainEqual(expect.objectContaining({
      operationType: "package_freight_payment", recordedAt: expect.any(String), reason: expect.any(String), contextJson: expect.any(String),
    }));

    const review = {
      ...issue, ...common("http-settlement-preview"), expectedRevision: after.revision,
      expectedSettlementSequence: after.settlement!.latest!.sequence, confirmedRevisionWithReceipts: true,
    };
    before = await snapshot();
    expect((await post("settlement.preview", review)).data).toMatchObject({ versionId: null, sequence: 2, receiptIds: [receipt.receiptId] });
    expect(await post("settlement.preview", { ...review, expectedSettlementSequence: 0 }, 409)).toHaveProperty("code", "FREIGHT_REVISION_CONFLICT");
    expect(await post("settlement.preview", review, 403, outsider)).toHaveProperty("error");
    expect(await snapshot()).toEqual(before);

    const bobClaim = after.people.find(row => row.personId === fixture.bobId)!.currentFreightClaims
      .find(row => row.outstandingMinor >= 1000)!;
    const bobReceipt = (await post("receipt.record", {
      ...common("http-partial-bob"), expectedRevision: after.revision, versionId: after.settlement!.latest!.id,
      debtorId: fixture.bobId, creditorId: fixture.organizerId, amountBrlCents: 1000,
      allocations: [{ claimId: bobClaim.id, amountBrlCents: 1000 }],
      confirmedExcess: false, returnsReceiptId: null, externalReference: "http-bob-partial-receipt",
    })).data;
    const partiallyPaid = await read();
    expect(pending(partiallyPaid)).toBe(1525);
    expect(partiallyPaid.allocations).toEqual(initial.allocations);
    await post("receipt.reverse", {
      ...common("http-reverse-alice"), expectedRevision: partiallyPaid.revision, receiptId: receipt.receiptId, confirmedRegistrationError: true,
    });
    const reversed = await read();
    expect(pending(reversed)).toBe(4050);
    expect(reversed.settlement?.claims.flatMap(row => row.receipts)).toContainEqual(expect.objectContaining({ id: receipt.receiptId, reversed: true }));
    expect(reversed.allocations).toEqual(initial.allocations);
    await post("receipt.reverse", {
      ...common("http-reverse-bob"), expectedRevision: reversed.revision, receiptId: bobReceipt.receiptId, confirmedRegistrationError: true,
    });
    expect(pending(await read())).toBe(5050);
  } finally {
    client.close();
    await Promise.all([user.dispose(), outsider.dispose()]);
  }
});
