import { and, eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "../db/connection";
import { readDatabaseSnapshot } from "../db/read-snapshot";
import { freightAllocations, freightPayments, freightReversals } from "../db/freight-schema";
import { freightRefunds, freightRefundReversals } from "../db/freight-refund-schema";
import * as schema from "../db/schema";
import { authorization } from "./authorization";
import { freightContent, freightContext } from "./freight-context";
import { netFreightSources } from "./freight-refunds";
import { packageCostComposition } from "./logistics-package-cost-composition";
import { logisticsPackageServices } from "./logistics-package-services";
import { addWorkflowMoney } from "./logistics-financials";
import { allocateFreightComponent } from "./package-freight-calculations";
import { packageSettlementServices } from "./package-settlement-services";

const componentNames = {
  product: "Preço efetivo",
  processing: "Taxa dos produtos",
  china: "Frete China",
  freight: "Frete Brasil",
  fee: "Taxa do frete",
  customs: "Receita",
} as const;

type ComponentKey = keyof typeof componentNames;
type PaymentState = "confirmed" | "pending" | "no_charge" | "unknown";
type Share = { personId: string; amountCents: number };
type Allocation = {
  component: ComponentKey;
  costItemId: string;
  unitIndex: number | null;
  amountCents: number;
  people: Share[] | null;
  source: "manifest" | "reservation_preview" | "legacy_bridge" | "freight_capture" | "freight_projection";
};

function sumCents(values: number[]) {
  return values.reduce(addWorkflowMoney, 0);
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function paymentState(noCharge: boolean, confirmed: boolean, known: boolean): PaymentState {
  if (noCharge) return "no_charge";
  if (confirmed) return "confirmed";
  return known ? "pending" : "unknown";
}

export function readPackageReconciliation(db: AppDatabase, userId: string, workspaceId: string, packageId: string) {
  return readDatabaseSnapshot(db, async tx => {
    const access = await authorization(tx, userId).requireActiveWorkspaceContext(workspaceId);
    const { pkg, payment } = await freightContext(tx, userId, packageId, workspaceId);
    const detail = await logisticsPackageServices(db, userId).getFromSnapshot(tx, packageId, { preferCapturedManifest: true });
    const settlement = access.kind === "shared"
      ? await packageSettlementServices(db, userId, workspaceId).getFromSnapshot(tx, packageId)
      : null;
    const valuation = detail.listValuation ?? detail.valuation;
    const composition = packageCostComposition(detail);
    const content = await freightContent(tx, packageId, true);
    const ids = [...new Set(detail.reservations.map(row => row.costItemId))];
    const itemIdentity = {
      name: schema.purchaseItems.name, variant: schema.purchaseItems.variant, visualKey: schema.purchaseItems.visualKey,
    };
    const additionalIdentity = {
      name: schema.purchaseAdditionalOrderItems.name, variant: schema.purchaseAdditionalOrderItems.variant, visualKey: schema.purchaseAdditionalOrderItems.visualKey,
    };
    const itemRows = ids.length ? await tx.select({ cost: schema.purchaseItemCosts, original: itemIdentity, additional: additionalIdentity })
      .from(schema.purchaseItemCosts)
      .leftJoin(schema.purchaseItems, eq(schema.purchaseItemCosts.purchaseItemId, schema.purchaseItems.id))
      .leftJoin(schema.purchaseAdditionalOrderItems, eq(schema.purchaseItemCosts.additionalOrderItemId, schema.purchaseAdditionalOrderItems.id))
      .where(inArray(schema.purchaseItemCosts.id, ids)) : [];
    const costs = itemRows.map(row => row.cost);
    const orderIds = [...new Set(costs.map(row => row.orderId))];
    const orderCharges = orderIds.length ? await tx.select().from(schema.purchaseCostCharges).where(and(
      inArray(schema.purchaseCostCharges.orderId, orderIds), eq(schema.purchaseCostCharges.chargeType, "products"),
    )) : [];
    const allocations: Allocation[] = [];
    const selected = new Set(detail.reservations.map(row => JSON.stringify([row.costItemId, row.unitIndex])));
    const selectedUnit = (costItemId: string, unitIndex: number) => selected.has(JSON.stringify([costItemId, unitIndex]));
    const rawItems = valuation?.items ?? detail.inheritedPreview?.items ?? [];
    for (const item of rawItems) {
      for (const key of ["product", "processing", "china"] as const) {
        const costItemId = item.costItemId;
        for (const unit of item.components.find(row => row.name === componentNames[key])?.units ?? []) {
          if (!selectedUnit(costItemId, unit.unitIndex)) continue;
          allocations.push({
            component: key, costItemId, unitIndex: unit.unitIndex, amountCents: unit.amountCents,
            people: unit.people,
            source: valuation ? "manifest" : "reservation_preview",
          });
        }
      }
    }

    const bridge = {
      freight: detail.legacyProjections.find(row => row.active && row.chargeType === "brazil_freight"),
      customs: detail.legacyProjections.find(row => row.active && row.chargeType === "customs"),
    };
    for (const key of ["freight", "fee", "customs"] as const) {
      const legacy = key === "customs" ? bridge.customs : bridge.freight;
      if (legacy) {
        for (const item of legacy.items) {
          const quantity = detail.reservations.filter(row => row.costItemId === item.costItemId).length;
          if (quantity !== item.capturedQuantity) continue;
          const charge = item.components.find(row => row.name === componentNames[key]);
          if (charge?.amountCents == null) continue;
          const people = charge.people.flatMap(row => row.amountCents === null ? [] : [{ personId: row.personId, amountCents: row.amountCents }]);
          const matchesCapturedPeople = item.people.every(person => {
            const sums = item.components.flatMap(component => component.people
              .filter(row => row.personId === person.personId && row.amountCents !== null)
              .map(row => row.amountCents!));
            return sumCents(sums) === person.amountCents;
          });
          allocations.push({
            component: key, costItemId: item.costItemId, unitIndex: null, amountCents: charge.amountCents,
            people: matchesCapturedPeople && people.length === charge.people.length && sumCents(people.map(row => row.amountCents)) === charge.amountCents ? people : null,
            source: "legacy_bridge",
          });
        }
        continue;
      }
      if (key !== "customs" && detail.usesFreightFunding) continue;
      if (!(key === "customs" ? detail.ownership.customs : detail.ownership.freight)) continue;
      const charge = valuation?.charges.find(row => row.name === componentNames[key]);
      const expected = composition.components.find(row => row.key === key)?.cents;
      if (charge?.amountCents !== expected) continue;
      for (const unit of charge?.units ?? []) {
        if (selectedUnit(unit.costItemId, unit.unitIndex)) allocations.push({ ...unit, component: key, source: "manifest" });
      }
    }

    const funding = payment ? await netFreightSources(tx, payment.id) : null;
    if (payment && funding && content.units.length && content.units.every(unit => unit.participants.some(person => person.weight > 0))) {
      const captured = content.hash === payment.contentHash && funding.active.length === 0;
      const stored = captured ? await tx.select().from(freightAllocations).where(and(
        eq(freightAllocations.paymentId, payment.id), eq(freightAllocations.contentHash, payment.contentHash),
        inArray(freightAllocations.component, ["historical", "fee"]),
      )) : [];
      for (const key of ["freight", "fee"] as const) {
        const column = key === "freight" ? "principalBrlCents" : "feeBrlCents";
        const expected = composition.components.find(row => row.key === key)?.cents;
        if (expected !== sumCents(funding.sources.map(row => row[column]))) continue;
        // A captured allocation is authoritative for its content. The existing allocator
        // projects current content after a pre-dispatch change or an actual freight refund.
        const cells = captured
          ? stored.filter(row => row.component === (key === "freight" ? "historical" : "fee"))
          : allocateFreightComponent({
            units: content.units,
            sources: funding.sources.map((row, order) => ({ sourceId: row.id, order, amountMinor: row[column] })),
          }).allocations;
        const byUnit = new Map<string, Map<string, number>>();
        for (const cell of cells) {
          const unitKey = JSON.stringify([cell.costItemId, cell.unitIndex]);
          const people = byUnit.get(unitKey) ?? new Map<string, number>();
          people.set(cell.personId, addWorkflowMoney(people.get(cell.personId) ?? 0, cell.amountMinor));
          byUnit.set(unitKey, people);
        }
        if (sumCents(cells.map(row => row.amountMinor)) !== expected) continue;
        for (const unit of content.units) {
          const amounts = byUnit.get(JSON.stringify([unit.costItemId, unit.unitIndex]));
          const people = amounts ? [...amounts].map(([personId, amountCents]) => ({ personId, amountCents })) : [];
          allocations.push({
            component: key, costItemId: unit.costItemId, unitIndex: unit.unitIndex,
            amountCents: sumCents(people.map(row => row.amountCents)), people,
            source: captured ? "freight_capture" : "freight_projection",
          });
        }
      }
    }

    const orderPayment = (orderId: string) => {
      const charge = orderCharges.find(row => row.orderId === orderId);
      return charge ? paymentState(charge.valueState === "no_charge", charge.paymentStatus === "paid", charge.paymentStatus === "pending") : "unknown";
    };
    const components = composition.components.map(component => {
      const rows = allocations.filter(row => row.component === component.key);
      const fromOrder = component.key === "product" || component.key === "china" || component.key === "processing";
      const noCharge = ("noCharge" in component && component.noCharge)
        || (component.cents === 0 && costs.length > 0 && (component.key === "product" && costs.every(row => row.effectivePriceState === "no_charge")
          || component.key === "china" && costs.every(row => row.chinaFreightState === "no_charge")));
      const isCustoms = component.key === "customs";
      const legacy = detail.legacyCharges.find(row => row.chargeType === (isCustoms ? "customs" : "brazil_freight"));
      const legacyProjection = isCustoms ? bridge.customs : fromOrder ? undefined : bridge.freight;
      const capturedAmounts = legacyProjection?.items.flatMap(item => item.components
        .filter(row => row.name === componentNames[component.key] && row.amountCents !== null).map(row => row.amountCents!)) ?? [];
      const cents = legacyProjection && capturedAmounts.length && !noCharge ? sumCents(capturedAmounts) : component.cents;
      const confirmed = (isCustoms ? detail.ownership.customs : detail.ownership.freight)
        ? !!(isCustoms ? pkg.customsPaidAt : pkg.freightPaidAt)
        : legacy?.paymentStatus === "paid" && !!legacy.paidAt;
      const states = [...new Set(orderIds.map(orderPayment))];
      const currentPayment: PaymentState | "mixed" = fromOrder
        ? states.length > 1 ? "mixed" : states[0] ?? "unknown"
        : paymentState(noCharge, confirmed, cents !== null);
      const itemCents = sumCents(rows.map(row => row.amountCents));
      const unitCents = sumCents(rows.filter(row => row.unitIndex !== null).map(row => row.amountCents));
      const personCents = sumCents(rows.flatMap(row => row.people?.map(share => share.amountCents) ?? []));
      const fullyPriced = cents !== null && (!fromOrder || rows.length === detail.reservations.length);
      return {
        ...component,
        cents,
        valueState: noCharge ? "no_charge" : cents === null ? "unknown" : fullyPriced ? "known" : "partial",
        paymentState: currentPayment,
        reconciliation: {
          itemCents, unitCents, personCents,
          itemsComplete: fullyPriced && itemCents === cents,
          unitsComplete: fullyPriced && unitCents === cents,
          peopleComplete: fullyPriced && personCents === cents,
        },
      };
    });

    function totals(rows: Allocation[]) {
      return components.map(({ key }) => {
        const parts = rows.filter(row => row.component === key);
        return { key, knownCents: parts.length ? sumCents(parts.map(row => row.amountCents)) : null };
      });
    }

    const items = itemRows.map(({ cost, original, additional }) => {
      const captured = valuation?.items.find(row => row.costItemId === cost.id);
      const preview = detail.inheritedPreview?.items.find(row => row.costItemId === cost.id);
      const units = detail.reservations.filter(row => row.costItemId === cost.id);
      const rows = allocations.filter(row => row.costItemId === cost.id);
      const unitRows = rows.filter(row => row.unitIndex !== null);
      return {
        costItemId: cost.id, orderId: captured?.orderId ?? cost.orderId, trackingId: captured?.trackingId ?? cost.trackingId,
        identity: original ?? additional,
        purchaseItemId: cost.purchaseItemId, additionalOrderItemId: cost.additionalOrderItemId,
        valuationVersion: captured?.valuationVersion ?? cost.valuationVersion,
        sourceQuantity: captured?.quantity ?? preview?.quantity ?? null,
        reservedQuantity: units.length, productPaymentState: orderPayment(captured?.orderId ?? cost.orderId),
        participants: captured?.participants ?? preview?.participants ?? null,
        components: totals(rows), knownCents: sumCents(rows.map(row => row.amountCents)),
        averageUnitKnownCents: units.length && unitRows.length
          && new Set(unitRows.map(row => row.unitIndex)).size === units.length
          ? Math.round(sumCents(unitRows.map(row => row.amountCents)) / units.length) : null,
        units: units.map(unit => {
          const parts = rows.filter(row => row.unitIndex === unit.unitIndex);
          return { reservationId: unit.id, unitIndex: unit.unitIndex, components: totals(parts), knownCents: sumCents(parts.map(row => row.amountCents)) };
        }),
      };
    });
    const peopleIds = new Set([
      ...items.flatMap(item => item.participants?.map(row => row.personId) ?? []),
      ...allocations.flatMap(row => row.people?.map(share => share.personId) ?? []),
      ...(settlement?.claims.flatMap(row => [row.creditorId, row.debtorId]) ?? []),
      ...(funding?.originalSources.map(row => row.personId) ?? []),
    ]);
    const currentClaims = settlement?.claims.filter(row => row.current) ?? [];
    const currencies = ["BRL", "CNY"] as const;
    const people = [...peopleIds].sort().map(personId => {
      const attributed = allocations.flatMap(row => (row.people ?? []).filter(share => share.personId === personId).map(share => ({ ...row, amountCents: share.amountCents })));
      const claims = currentClaims.filter(row => row.debtorId === personId || row.creditorId === personId);
      const byTransfer = new Map<string, typeof claims>();
      for (const claim of claims) {
        const key = JSON.stringify([claim.debtorId, claim.creditorId, claim.currency]);
        const rows = byTransfer.get(key) ?? [];
        rows.push(claim);
        byTransfer.set(key, rows);
      }
      const transfers = [...byTransfer.values()].map(rows => ({
        debtorId: rows[0].debtorId, creditorId: rows[0].creditorId, currency: rows[0].currency,
        claimIds: rows.map(row => row.id),
        parts: rows.map(({ id, component, amountMinor }) => ({ id, component, amountMinor })),
        outstandingMinor: sumCents(rows.map(row => row.outstandingMinor)),
        appliedMinor: sumCents(rows.map(row => row.amountMinor - row.outstandingMinor)),
      }));
      const positions = currencies.map(currency => ({
        currency,
        payableMinor: sumCents(transfers.filter(row => row.currency === currency && row.debtorId === personId).map(row => row.outstandingMinor)),
        receivableMinor: sumCents(transfers.filter(row => row.currency === currency && row.creditorId === personId).map(row => row.outstandingMinor)),
      })).filter(row => row.payableMinor > 0 || row.receivableMinor > 0);
      return {
        personId, components: totals(attributed), knownCents: sumCents(attributed.map(row => row.amountCents)),
        historicalFundingCents: sumCents(funding?.originalSources.filter(row => row.personId === personId).map(row => row.principalBrlCents + row.feeBrlCents) ?? []),
        currentFreightClaims: claims, transfers, positions,
      };
    });

    const payments = await tx.select().from(freightPayments).where(eq(freightPayments.packageId, packageId));
    const paymentIds = payments.map(row => row.id);
    const reversals = paymentIds.length ? await tx.select().from(freightReversals).where(inArray(freightReversals.paymentId, paymentIds)) : [];
    const refunds = paymentIds.length ? await tx.select().from(freightRefunds).where(inArray(freightRefunds.paymentId, paymentIds)) : [];
    const refundReversals = refunds.length ? await tx.select().from(freightRefundReversals).where(inArray(freightRefundReversals.refundId, refunds.map(row => row.id))) : [];
    const operationIds = [...new Set([
      ...payments.map(row => row.operationId),
      ...reversals.map(row => row.operationId),
      ...refunds.map(row => row.operationId),
      ...refundReversals.map(row => row.operationId),
    ])];
    const freightOperations = operationIds.length
      ? await tx.select().from(schema.financialOperations).where(inArray(schema.financialOperations.id, operationIds))
      : [];
    const events = detail.events.map(event => {
      const revision = record(event.after).revision;
      const packageRevision = typeof revision === "number" && Number.isSafeInteger(revision) ? revision : null;
      return {
        id: event.id, code: event.action, recordedAt: event.createdAt, reason: event.reason, actorId: event.actorId,
        context: { workspaceId, packageId, before: event.before, after: event.after },
        packageRevision, manifestId: detail.manifests.find(row => row.revision === packageRevision)?.id ?? null,
      };
    });
    const legacyEvents = pkg.legacyPackageId ? await tx.select().from(schema.purchaseCostPackageEvents)
      .where(eq(schema.purchaseCostPackageEvents.packageId, pkg.legacyPackageId)) : [];
    return {
      packageId, workspaceId, revision: pkg.revision,
      capturedManifestRevision: valuation && pkg.contentClosedAt
        ? detail.manifests.reduce<number | null>((latest, row) => latest === null ? row.revision : Math.max(latest, row.revision), null)
        : null,
      complete: components.every(row => row.reconciliation.unitsComplete && row.reconciliation.peopleComplete),
      peopleComplete: components.every(row => row.reconciliation.peopleComplete),
      attributedKnownCents: sumCents(people.map(row => row.knownCents)),
      outstandingFreight: currencies.filter(currency => currentClaims.some(row => row.currency === currency))
        .map(currency => ({ currency, amountMinor: sumCents(currentClaims.filter(row => row.currency === currency).map(row => row.outstandingMinor)) })),
      knownCents: sumCents(components.flatMap(row => row.cents === null ? [] : [row.cents])),
      valuationError: detail.valuationError,
      components, items, people, allocations,
      freightFunding: payment ? {
        paymentId: payment.id, historicalCents: payment.principalBrlCents + payment.feeBrlCents,
        sources: funding!.originalSources,
      } : null,
      settlement: settlement ? { scope: "international_freight" as const, ...settlement } : null,
      history: {
        events, legacyEvents,
        manifests: detail.manifests.map(row => ({ id: row.id, packageId: row.packageId, revision: row.revision, createdAt: row.createdAt, createdBy: row.createdBy })),
        freightOperations, payments, reversals, refunds, refundReversals,
      },
    };
  });
}
