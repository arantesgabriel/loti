import { describe, expect, it } from "vitest";
import { packageCostComposition } from "@/lib/domain/logistics-package-cost-composition";

const base = {
  ownership: { freight: true, customs: true },
  legacyCharges: [],
  legacyProjections: [],
  valuation: null,
  listValuation: {
    items: [{ components: [
      { name: "Preço efetivo", units: [{ amountCents: 5000 }] },
      { name: "Taxa dos produtos", units: [{ amountCents: 68 }] },
      { name: "Frete China", units: [{ amountCents: 1800 }] },
    ] }],
  },
};

const freight = [
  { id: "F1", freightState: "pending", freightCents: null, freightFeeCents: null, freightPaidAt: null },
  { id: "F2", freightState: "known", freightCents: 7500, freightFeeCents: 75, freightPaidAt: null },
  { id: "F3", freightState: "known", freightCents: 7500, freightFeeCents: 75, freightPaidAt: new Date(0) },
  { id: "F4", freightState: "no_charge", freightCents: null, freightFeeCents: 0, freightPaidAt: null },
] as const;
const customs = [
  { id: "R1", customsState: "pending", customsCents: null, customsPaidAt: null },
  { id: "R2", customsState: "known", customsCents: 4500, customsPaidAt: null },
  { id: "R3", customsState: "known", customsCents: 4500, customsPaidAt: new Date(0) },
  { id: "R4", customsState: "no_charge", customsCents: null, customsPaidAt: null },
] as const;

describe("package cost composition", () => {
  it.each(freight.flatMap(shipping => customs.map(tax => [shipping.id + tax.id, shipping, tax] as const)))(
    "%s uses the known costs regardless of payment state", (_, shipping, tax) => {
      const pkg = { ...shipping, ...tax };
      const result = packageCostComposition({ ...base, pkg });
      expect(result.components.map(row => row.cents)).toEqual([
        5000, 68, 1800, shipping.freightState === "no_charge" ? 0 : shipping.freightCents,
        shipping.freightFeeCents, tax.customsState === "no_charge" ? 0 : tax.customsCents,
      ]);
      expect(result.knownCents).toBe(6868 + (shipping.freightCents ?? 0) + (shipping.freightFeeCents ?? 0) + (tax.customsCents ?? 0));
      expect(result.complete).toBe(shipping.freightState !== "pending" && tax.customsState !== "pending");
    },
  );

  it("F5 includes known freight while the fee is still unknown", () => {
    const pkg = { ...freight[1], freightFeeCents: null, ...customs[1] };
    const result = packageCostComposition({ ...base, pkg });
    expect(result).toMatchObject({ complete: false, hasKnownCost: true, knownCents: 18868 });
    expect(result.components[4].cents).toBeNull();
  });

  it("distinguishes an explicit zero from the absence of any priced component", () => {
    const empty = { ...base, listValuation: null };
    expect(packageCostComposition({ ...empty, pkg: { ...freight[0], ...customs[0] } })).toMatchObject({ hasKnownCost: false, knownCents: 0 });
    expect(packageCostComposition({ ...empty, pkg: { ...freight[0], ...customs[3] } })).toMatchObject({ hasKnownCost: true, knownCents: 0 });
  });
});
