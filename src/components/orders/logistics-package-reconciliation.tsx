"use client";

import { ArrowLeft, ChevronDown, ChevronRight, Package, Users } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/loading";
import { formatBrlMinor, formatCnyMinor } from "@/lib/domain/financial-money";
import type { readPackageReconciliation } from "@/lib/domain/logistics-package-reconciliation";
import "./logistics-package-reconciliation.css";

export type Reconciliation = Awaited<ReturnType<typeof readPackageReconciliation>>;
type CostRows = Reconciliation["items"][number]["components"];
type PersonName = (id: string) => string;
type Currency = "BRL" | "CNY";
const money = (amount: number, currency: Currency) => currency === "BRL" ? formatBrlMinor(amount) : formatCnyMinor(amount);
const labels = {
  product: "Produto",
  processing: "Processamento do pagamento",
  china: "Frete na China",
  freight: "Frete internacional",
  fee: "Taxa do frete",
  customs: "Receita Federal",
};
const paymentLabels = {
  confirmed: "Pagamento confirmado",
  pending: "Pagamento pendente",
  no_charge: "Sem cobrança",
  unknown: "Pagamento sem confirmação",
  mixed: "Estados de pagamento diferentes",
};
const fundingLabels = { balance: "Saldo HubBuy", pix: "Pix externo", card: "Cartão externo", topup_fee: "Taxa de recarga" };

export function ReconciliationState({ data, busy, error, retry, children }: {
  data: Reconciliation | null;
  busy: boolean;
  error: string;
  retry: () => void;
  children: (value: Reconciliation) => ReactNode;
}) {
  return <div aria-busy={busy} className="package-v22-reading">
    {error && <div className="package-v22-card" role="alert">
      <p>{error}</p>
      <Button size="sm" variant="outline" onClick={retry}>Tentar novamente</Button>
    </div>}
    {data ? children(data) : !error && <div className="package-v22-card">
      <Skeleton className="h-12 w-full" />
      <LoadingStatus>Carregando composição e repasses…</LoadingStatus>
    </div>}
  </div>;
}

function CostComponents({ data, rows, scope, productPayment }: {
  data: Reconciliation;
  rows: CostRows;
  scope: "item" | "unit" | "person";
  productPayment?: Reconciliation["items"][number]["productPaymentState"];
}) {
  const [showCharges, setShowCharges] = useState(false);
  const groups = [
    { title: "Até o armazém", components: ["product", "processing", "china"] },
    { title: "Envio internacional", components: ["freight", "fee"] },
    { title: "Receita Federal", components: ["customs"] },
  ].map(group => {
    const entries = rows.filter(row => group.components.includes(row.key));
    const known = entries.flatMap(row => row.knownCents === null ? [] : [row.knownCents]);
    return { ...group, entries, knownCents: known.length ? known.reduce((total, cents) => total + cents, 0) : null };
  });
  return <div className="package-v22-component-groups" data-show-charges={showCharges || scope !== "item"}>
    {scope === "item" && groups.some(group => (group.knownCents ?? 0) > 0) &&
      <div className="package-v22-cost-rail" aria-hidden="true">{groups.map((group, index) => (group.knownCents ?? 0) > 0 &&
        <span key={group.title} data-group={index} style={{ flexGrow: group.knownCents ?? 0 }} />)}</div>}
    {groups.map(group => <section key={group.title}>
      <div className="package-v22-group-header"><h4>{group.title}</h4>
        <strong>{group.knownCents === null ? "—" : formatBrlMinor(group.knownCents)}</strong>
      </div>
      {group.components.includes("customs") && <small className="package-v22-customs-status">
        {paymentLabels[data.components.find(row => row.key === "customs")?.paymentState ?? "unknown"]}
      </small>}
      <dl className="package-v22-ledger">
        {group.entries.map(row => {
          const state = data.components.find(component => component.key === row.key);
          const inherited = row.key === "product" || row.key === "processing" || row.key === "china";
          const payment = (inherited ? productPayment : undefined) ?? state?.paymentState;
          const noCharge = state?.valueState === "no_charge";
          const incomplete = state && !(scope === "person" ? state.reconciliation.peopleComplete
            : scope === "unit" ? state.reconciliation.unitsComplete : state.reconciliation.itemsComplete);
          return <div key={row.key}>
            <dt>{labels[row.key]}<small>
              {noCharge ? paymentLabels.no_charge
                : row.knownCents === null ? state?.cents == null ? "Valor não informado" : "Detalhamento indisponível"
                : incomplete ? "Distribuição parcial no pacote"
                : payment ? paymentLabels[payment] : null}
            </small></dt>
            <dd>{row.knownCents !== null ? formatBrlMinor(row.knownCents) : "—"}</dd>
          </div>;
        })}
      </dl>
    </section>)}
    {scope === "item" && <Button className="package-v22-charges-toggle" size="sm" variant="ghost"
      aria-expanded={showCharges} onClick={() => setShowCharges(value => !value)}>
      {showCharges ? "Recolher encargos" : "Ver todos os encargos"} <ChevronDown size={14} aria-hidden="true" />
    </Button>}
  </div>;
}

export function ReconciledProducts({ data, identity, personName, selected, onSelect, onPerson }: {
  data: Reconciliation;
  identity: (item: Reconciliation["items"][number]) => { marker: ReactNode; actions: ReactNode };
  personName: PersonName;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onPerson: (id: string) => void;
}) {
  if (!data.items.length) return <EmptyState icon={Package} title="Nenhum produto no pacote" description="Os produtos aparecem quando há unidades reservadas." />;
  return <section className="package-v22-card package-v22-breakdown" aria-labelledby="orders-package-content-title" id="package-product-composition">
    <header className="package-v22-reading-header">
      <h2 id="orders-package-content-title">Produtos do pacote</h2>
      <div><small>{data.complete ? "Custo total" : "Custo parcial"}</small>
        <strong>{data.components.some(row => row.cents !== null) ? formatBrlMinor(data.knownCents) : "—"}</strong></div>
    </header>
    <div aria-hidden="true" className="package-v22-product-grid package-v22-column-labels">
      <span>Produto e participantes</span><span>Qtd.</span><span>Custo por un. / médio</span><span>Total da linha</span><span />
    </div>
    <ul className="package-v22-rows">
      {data.items.map(item => {
        const product = identity(item);
        const expanded = selected === item.costItemId;
        const hasCost = item.components.some(row => row.knownCents !== null);
        const amount = hasCost ? formatBrlMinor(item.knownCents) : "—";
        const average = item.averageUnitKnownCents === null ? "—" : formatBrlMinor(item.averageUnitKnownCents);
        return <li key={item.costItemId}>
          <button type="button" id={`package-product-trigger-${item.costItemId}`} className="package-v22-product-grid package-v22-reading-row"
            aria-expanded={expanded} aria-controls={`package-product-${item.costItemId}`}
            onClick={() => onSelect(expanded ? null : item.costItemId)}>
            <span className="package-v22-identity">{product.marker}<span><strong>{item.identity?.name ?? "Item da origem financeira"}</strong>
              {item.identity?.variant && <small>{item.identity.variant}</small>}
              <small>{item.participants?.length === 1 ? personName(item.participants[0].personId)
                : item.participants?.length ? `${item.participants.length} participantes` : "Participantes indisponíveis"}</small>
            </span></span>
            <span className="package-v22-quantity">{item.reservedQuantity}<span> un.</span></span>
            <span className="package-v22-unit-price"><small>{item.reservedQuantity > 1 ? "Média por un." : "Por un."}{!data.complete && " · parcial"}</small>{average}</span>
            <strong className="package-v22-line-total"><small>Total{!data.complete && " parcial"}</small>{amount}</strong>
            <ChevronDown className="package-v22-expand" size={16} aria-hidden="true" />
          </button>
          <div id={`package-product-${item.costItemId}`} className="package-v22-reading-detail" hidden={!expanded}>
            {expanded && <>
              <CostComponents data={data} rows={item.components} scope="item" productPayment={item.productPaymentState} />
              <h4>Unidades reservadas {item.sourceQuantity === null ? `· ${item.reservedQuantity}` : `· ${item.reservedQuantity} de ${item.sourceQuantity}`}</h4>
              {item.sourceQuantity === null && <p>Quantidade do pedido indisponível.</p>}
              <ul className="package-v22-rows">
                {item.units.map(unit => <li key={unit.reservationId}><details>
                  <summary>Unidade {unit.unitIndex + 1} · {unit.components.some(row => row.knownCents !== null) ? formatBrlMinor(unit.knownCents) : "Valor indisponível"}</summary>
                  <CostComponents data={data} rows={unit.components} scope="unit" productPayment={item.productPaymentState} />
                  {data.allocations.filter(row => row.costItemId === item.costItemId && row.unitIndex === unit.unitIndex).some(row => row.people?.length) &&
                    <dl className="package-v22-ledger">{data.allocations
                      .filter(row => row.costItemId === item.costItemId && row.unitIndex === unit.unitIndex)
                      .flatMap(row => (row.people ?? []).map(share => <div key={`${row.component}:${share.personId}`}>
                        <dt>{personName(share.personId)}<small>{labels[row.component]}</small></dt>
                        <dd>{formatBrlMinor(share.amountCents)}</dd>
                      </div>))}</dl>}
                </details></li>)}
              </ul>
              {item.participants?.length ? <details><summary>Ver participantes</summary><div className="package-v22-reading-actions">
                {item.participants.map(row => <Button key={row.personId} size="sm" variant="ghost" onClick={() => onPerson(row.personId)}>
                  Ver extrato de {personName(row.personId)} <ChevronRight size={14} aria-hidden="true" />
                </Button>)}
              </div></details> : <p>Rateio por participante indisponível.</p>}
              {product.actions}
            </>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}

type Person = Reconciliation["people"][number];
function Positions({ person }: { person: Person }) {
  if (!person.positions.length) return <small>{person.currentFreightClaims.length ? "Repasse quitado" : "Sem repasse emitido"}</small>;
  return <>{person.positions.map(position => <span className="package-v22-position" key={position.currency}>
    {position.payableMinor > 0 && <span><strong>{money(position.payableMinor, position.currency)}</strong><small>A pagar pelo frete</small></span>}
    {position.receivableMinor > 0 && <span><strong>{money(position.receivableMinor, position.currency)}</strong><small>A receber pelo frete</small></span>}
  </span>)}</>;
}

type ReconciliationActions = {
  canRecord: (claimId: string) => boolean;
  record: (claimId: string) => void;
  canReverse: (receiptId: string) => boolean;
  reverse: (receiptId: string) => void;
};
export const ReconciliationActionsContext = createContext<ReconciliationActions | null>(null);

export function ReconciledParticipants({ data, personName, selected, onSelect, onProduct, actionsAvailable }: {
  data: Reconciliation;
  personName: PersonName;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onProduct: (id: string) => void;
  actionsAvailable: boolean;
}) {
  const availableActions = useContext(ReconciliationActionsContext);
  const actions = actionsAvailable ? availableActions : null;
  const person = data.people.find(row => row.personId === selected);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (person?.personId) heading.current?.focus({ preventScroll: true });
  }, [person?.personId]);

  if (!data.people.length) return <EmptyState icon={Users} title="Nenhum participante no pacote" description="Os custos atribuídos aparecem quando há dados de rateio." />;
  const peopleList = <section className="package-v22-card package-v22-breakdown package-v22-people-list">
    <header className="package-v22-reading-header">
      <div><h2>Participantes</h2><small>{data.people.length} {data.people.length === 1 ? "pessoa" : "pessoas"}</small></div>
      {!person && <><div><small>{data.peopleComplete ? "Custo atribuído total" : "Custo atribuído parcial"}</small>
        <strong>{data.people.some(row => row.components.some(component => component.knownCents !== null))
          ? formatBrlMinor(data.attributedKnownCents) : "—"}</strong></div>
      <div>{data.outstandingFreight.map(row => <span className="package-v22-position" key={row.currency}>
        <small>Repasses em aberto</small><strong>{money(row.amountMinor, row.currency)}</strong>
      </span>)}</div></>}
    </header>
    <ul className="package-v22-rows">
      {data.people.map(row => <li key={row.personId}>
        <button type="button" className="package-v22-person-grid package-v22-reading-row" id={`package-person-${row.personId}`}
          aria-current={row.personId === selected ? "true" : undefined} onClick={() => onSelect(row.personId)}>
          <span className="package-v22-identity"><Avatar name={personName(row.personId)} /><span><strong>{personName(row.personId)}</strong>
            <small>Custo atribuído · {row.components.some(component => component.knownCents !== null) ? formatBrlMinor(row.knownCents) : "Indisponível"}</small></span></span>
          <span className="package-v22-person-position"><Positions person={row} /></span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </li>)}
    </ul>
  </section>;
  if (!person) return peopleList;

  const settlement = data.settlement;
  const latest = settlement?.latest;
  const receipts = settlement?.receipts.filter(row => row.debtorId === person.personId || row.creditorId === person.personId) ?? [];
  const fundingSources = [...new Set(data.freightFunding?.sources.filter(row => row.personId === person.personId)
    .map(row => fundingLabels[row.kind]))];
  const products = data.items.filter(item => item.participants?.some(row => row.personId === person.personId)
    || data.allocations.some(row => row.costItemId === item.costItemId && row.people?.some(share => share.personId === person.personId)));
  return <div className="package-v22-statement-layout">
    <div className="package-v22-statement-sidebar">{peopleList}</div>
    <div className="package-v22-statement">
    <Button size="sm" variant="ghost" onClick={() => {
      const id = person.personId;
      onSelect(null);
      requestAnimationFrame(() => document.getElementById(`package-person-${id}`)?.focus({ preventScroll: true }));
    }}><ArrowLeft size={14} aria-hidden="true" />Voltar aos participantes</Button>
    <section className="package-v22-card package-v22-breakdown">
      <header className="package-v22-reading-header">
        <div className="package-v22-identity"><Avatar name={personName(person.personId)} /><div>
          <h2 tabIndex={-1} ref={heading}>{personName(person.personId)}</h2><small>Extrato do pacote</small>
        </div></div>
      </header>
      <div className="package-v22-statement-metrics">
        <div><small>{data.peopleComplete ? "Custo atribuído" : "Custo atribuído parcial"}</small>
          <strong>{person.components.some(row => row.knownCents !== null) ? formatBrlMinor(person.knownCents) : "—"}</strong></div>
        <div><Positions person={person} /></div>
      </div>
      <section className="package-v22-statement-section" aria-label="Acerto do frete">
        <h3 id="package-person-freight" tabIndex={-1}>Acerto do frete</h3>
        {latest && <p>Versão {latest.sequence}{settlement?.needsReview && " · Revisão necessária"}</p>}
        {latest?.fromCnyMinor && latest.toBrlCents && <p>
          Conversão registrada · {formatCnyMinor(latest.fromCnyMinor)} → {formatBrlMinor(latest.toBrlCents)}
          {latest.pairDate && ` · ${new Date(latest.pairDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })}`}
          {latest.pairReason && ` · ${latest.pairReason}`}
        </p>}
        {person.currentFreightClaims.length > 0 ? <ul className="package-v22-rows">
          {person.transfers.map(transfer => {
            const recordable = transfer.claimIds.find(id => actions?.canRecord(id));
            return <li className="package-v22-transfer" key={transfer.claimIds[0]}>
              <strong>{personName(transfer.debtorId)} → {personName(transfer.creditorId)}</strong>
              <details><summary>Detalhar repasse</summary><dl className="package-v22-ledger">
                {transfer.parts.map(part => <div key={part.id}><dt>{part.component === "fee" ? "Taxa do frete" : part.component === "principal" ? "Frete internacional" : part.component === "net" ? "Posição líquida" : "Ajuste de revisão"}</dt>
                  <dd>{money(part.amountMinor, transfer.currency)}</dd></div>)}
                <div><dt>Repasse aplicado</dt><dd>{money(transfer.appliedMinor, transfer.currency)}</dd></div>
                <div><dt>Saldo em aberto</dt><dd>{money(transfer.outstandingMinor, transfer.currency)}</dd></div>
              </dl></details>
              {recordable && <Button size="sm" onClick={() => actions?.record(recordable)}>Registrar repasse recebido</Button>}
            </li>;
          })}
        </ul> : <p>Nenhuma obrigação no acerto vigente.</p>}
      </section>
      {person.historicalFundingCents > 0 && <section className="package-v22-statement-section">
        <h3>Origem do financiamento</h3>
        <p><strong>{formatBrlMinor(person.historicalFundingCents)}</strong> · Financiamento histórico
          {fundingSources.length > 0 && ` · ${fundingSources.join(", ")}`}</p>
      </section>}
      <details className="package-v22-statement-section">
        <summary>Composição do custo <small>{products.length} {products.length === 1 ? "linha de produto" : "linhas de produto"} · 6 componentes</small></summary>
        <CostComponents data={data} rows={person.components} scope="person" />
        <div className="package-v22-reading-actions">{products.map(item => <Button key={item.costItemId} size="sm" variant="ghost" onClick={() => onProduct(item.costItemId)}>
          {item.identity?.name ? `Ver ${item.identity.name}` : "Ver produto"} <ChevronRight size={14} aria-hidden="true" />
        </Button>)}</div>
      </details>
      <section className="package-v22-statement-section">
        <h3>Repasses e recibos</h3>
        {receipts.length ? <ul className="package-v22-rows">{receipts.map(row => {
          const operation = settlement?.operations.find(op => op.id === row.operationId);
          const reversed = settlement?.reversals.some(reversal => reversal.receiptId === row.id);
          return <li className="package-v22-transfer" key={row.id}>
            <strong>{formatBrlMinor(row.amountBrlCents)} · {personName(row.debtorId)} → {personName(row.creditorId)}</strong>
            <p>{reversed ? "Registro anulado" : row.returnsReceiptId ? "Devolução registrada" : "Repasse registrado"}
              {operation?.occurredAt && ` · ${new Date(operation.occurredAt).toLocaleString("pt-BR")}`}
              {row.externalReference && ` · ${row.externalReference}`}</p>
            {operation?.reason && <p>{operation.reason}</p>}
            {actions?.canReverse(row.id) && <Button size="sm" variant="ghost" onClick={() => actions.reverse(row.id)}>Anular registro</Button>}
          </li>;
        })}</ul> : <p>Nenhum repasse registrado.</p>}
      </section>
    </section>
    </div>
  </div>;
}
