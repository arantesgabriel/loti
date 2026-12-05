import type { logisticsPackageServices } from "./logistics-package-services";
import { DomainError } from "./errors";

type PackageDetail = Awaited<ReturnType<ReturnType<typeof logisticsPackageServices>["get"]>>;
type Charge = PackageDetail["legacyCharges"][number];
type CompositionInput = {
  pkg: Pick<PackageDetail["pkg"], "freightState" | "freightCents" | "freightFeeCents" | "customsState" | "customsCents">;
  ownership: PackageDetail["ownership"];
  legacyCharges: Pick<Charge, "chargeType" | "valueState" | "amountCents">[];
  legacyProjections: Pick<PackageDetail["legacyProjections"][number], "active" | "chargeType" | "finalCents">[];
  valuation: { items: { components: { name: string; units: { amountCents: number }[] }[] }[] } | null;
  listValuation: CompositionInput["valuation"];
  inheritedPreview?: PackageDetail["inheritedPreview"];
};

export function packageCostComposition(detail: CompositionInput) {
  const { pkg, ownership, legacyCharges, legacyProjections } = detail;
  const valuation = detail.listValuation ?? detail.valuation ?? detail.inheritedPreview;
  const inherited = (name: string) => {
    const matchingUnits = valuation?.items.flatMap(item => item.components
      .filter(component => component.name === name)
      .flatMap(component => component.units)) ?? [];
    return matchingUnits.length ? matchingUnits.reduce((total, unit) => total + unit.amountCents, 0) : null;
  };

  const legacyFreight = !ownership.freight && legacyCharges.find(charge => charge.chargeType === "brazil_freight");
  const legacyCustoms = !ownership.customs && legacyCharges.find(charge => charge.chargeType === "customs");
  const freightState = legacyFreight ? legacyFreight.valueState : pkg.freightState;
  const customsState = legacyCustoms ? legacyCustoms.valueState : pkg.customsState;
  const freight = freightState === "no_charge" ? 0 : freightState === "known"
    ? (legacyFreight ? legacyFreight.amountCents : pkg.freightCents)
    : null;
  const legacyFreightTotal = legacyProjections.find(charge => charge.active && charge.chargeType === "brazil_freight")?.finalCents;
  const fee = freightState === "no_charge" ? 0 : freight === null ? null : legacyFreight
    ? (legacyFreightTotal == null ? null : legacyFreightTotal - freight)
    : pkg.freightFeeCents;
  const customs = customsState === "no_charge" ? 0 : customsState === "known"
    ? (legacyCustoms ? legacyCustoms.amountCents : pkg.customsCents)
    : null;

  const components = [
    { key: "product", label: "Produto", cents: inherited("Preço efetivo") },
    { key: "processing", label: "Processamento do pagamento", cents: inherited("Taxa dos produtos") },
    { key: "china", label: "Frete na China", cents: inherited("Frete China") },
    { key: "freight", label: "Frete internacional", cents: freight, noCharge: freightState === "no_charge" },
    { key: "fee", label: "Taxa do frete", cents: fee, noCharge: freightState === "no_charge" },
    { key: "customs", label: "Receita Federal", cents: customs, noCharge: customsState === "no_charge" },
  ] as const;
  const total = components.reduce((sum, component) => sum + BigInt(component.cents ?? 0), 0n);
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new DomainError("O total do pacote excede o limite seguro de valores.", 409);
  }
  return {
    components,
    complete: !detail.inheritedPreview && components.every(component => component.cents !== null),
    hasKnownCost: components.some(component => component.cents !== null),
    knownCents: Number(total),
  };
}
