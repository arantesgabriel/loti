"use client";
import { useId, type ReactNode } from "react";
import { Boxes, Camera, ImageOff, Info, ReceiptText } from "lucide-react";
import { ProductCategoryMarker } from "@/components/product-category-icons";
import { Avatar } from "@/components/shared";
import { LoadingStatus, Skeleton } from "@/components/ui/loading";
import { QcGalleryButton } from "@/components/qc/qc-components";
import { formatMoney } from "@/lib/domain/money";
import { OrdersBadge, useOrdersCompact } from "./orders-workspace";
import { orderStage, projectArrival } from "./orders-list-state";
import type { WarehouseData } from "./orders-screen";
import { OrdersStepper } from "./orders-stepper";
import { OrderItemActions } from "./order-item-actions";
import "./order-detail-panel.css";

type Row = WarehouseData["rows"][number];

type DetailProps = {
  pendingArrival?: number;
  row: Row; data: WarehouseData; members: { id: string; name: string }[];
} & ({ readOnly: true } | {
  readOnly?: false;
  quantity: number; disabled: boolean; returnTo: string; onAddToPackage: () => void;
  onSelect: (row: Row, quantity: number) => void; onReceive: (row: Row, mode?: "correct") => void; onChanged: (replacement?: { previousId: string; nextId: string }) => void;
});


export function OrderDetailPanel(props: DetailProps) {
  const { row, data, members } = props;
  const id = useId();
  const compact = useOrdersCompact();
  const displayed = props.pendingArrival ? projectArrival(row, props.pendingArrival) : row;
  const stage = orderStage(displayed, data.packages);
  const origin = data.origins.find(item => item.trackingId === row.cost.trackingId);
  const received = displayed.reviewState === "pending_review" ? null : displayed.receivedUnits.filter(unit => !row.cancelledUnits.includes(unit)).length;
  const content = (originAction?: ReactNode, secondaryActions?: ReactNode) => <>
    <section className="orders-detail-section" aria-labelledby={id + "-quantities"}>
      <h3 id={id + "-quantities"}><Boxes size={15} aria-hidden="true" />Quantidades e logística</h3>
      <dl className="orders-item-quantities">
        {([["Compradas", row.quantity], ["Recebidas", received], ["Disponíveis para pacote", row.availableUnits.length], ["Em pacotes", row.reservations.length], ...(row.cancelledUnits.length ? [["Canceladas", row.cancelledUnits.length]] : [])] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd data-missing={value === null}>{value === null ? "Sem registro" : value + " un."}</dd></div>)}
      </dl>
      {stage.detail && stage.detail !== stage.label && (!row.reservations.length || stage.label === "Etapas diferentes") && <p className="orders-item-stage-detail">{stage.detail}</p>}
      {row.reservations.length > 0 && <ul className="orders-item-packages">{[...new Set(row.reservations.map(reservation => reservation.packageId))].map(packageId => {
        const count = row.reservations.filter(reservation => reservation.packageId === packageId).length;
        return <li key={packageId}><a href={`/packages/detail/${encodeURIComponent(packageId)}`}><span>{data.packages.find(pkg => pkg.id === packageId)?.name ?? "Ver pacote"}</span><small>{count} {count === 1 ? "unidade" : "unidades"}</small></a></li>;
      })}</ul>}
      {!props.readOnly && row.availableUnits.length > 0 && <div className="orders-item-selection"><span>Selecionar unidades</span><OrdersStepper name={row.name} value={props.quantity} max={row.availableUnits.length} disabled={props.disabled} onChange={quantity => props.onSelect(row, quantity)} /></div>}
    </section>
    <section className="orders-detail-section" aria-labelledby={id + "-costs"}>
      <h3 id={id + "-costs"}><ReceiptText size={15} aria-hidden="true" />Custos do pedido</h3>
      <div className="orders-item-cost-surface">
        <p className="orders-item-total"><span>Custo até o armazém</span><strong>{row.financial ? formatMoney(row.financial.total.finalCents ?? row.financial.total.knownCents) : "Indefinido"}</strong>{row.financial?.total.finalCents === null && <small>Parcial</small>}</p>
        {row.financial && <dl className="orders-item-costs">{([["Produto", row.financial.product], ["Frete na China", row.financial.china], ["Taxa", row.financial.productFee]] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{formatMoney(value.finalCents ?? value.knownCents)}{value.finalCents === null && <small>Parcial</small>}</dd></div>)}</dl>}
      </div>
      <p className="orders-item-payment">{row.paymentStatus === "paid" ? "Produtos pagos" : "Pagamento não confirmado"}</p>
    </section>
    <section className="orders-detail-section" aria-labelledby={id + "-info"}>
      <h3 id={id + "-info"}><Info size={15} aria-hidden="true" />Informações do pedido</h3>
      <dl className="orders-item-package-meta">
        <div><dt>{row.participants.length === 1 ? "Participante" : "Participantes"}</dt><dd className="orders-detail-people">{row.participants.length ? row.participants.map(person => { const name = members.find(member => member.id === person.personId)?.name ?? "Membro"; return <span key={person.personId}><Avatar name={name} />{name}</span>; }) : "Sem participantes"}</dd></div>
        <div><dt>Conta HubBuy</dt><dd>{row.accountId ? data.accounts.find(account => account.id === row.accountId)?.label ?? "Conta vinculada" : "Sem conta vinculada"}</dd></div>
        {originAction && <div><dt>Compra de origem</dt><dd>{originAction}</dd></div>}
      </dl>
      {secondaryActions}
    </section>
    <section className="orders-detail-section orders-item-qc" aria-labelledby={id + "-qc"}>
      <div className="orders-detail-section-heading"><h3 id={id + "-qc"}><Camera size={15} aria-hidden="true" />Fotos QC</h3><small>{row.qcCount} {row.qcCount === 1 ? "foto" : "fotos"}</small></div>
      {row.qcCount === 0 ? <p className="orders-qc-empty"><ImageOff size={16} aria-hidden="true" />Nenhuma foto disponível</p> : origin ? <QcGalleryButton key={`${origin.purchaseId}:${row.costItemId}`} purchaseId={origin.purchaseId} itemId={row.cost.purchaseItemId ? `purchase:${row.cost.purchaseItemId}` : `additional:${row.cost.additionalOrderItemId}`} itemName={row.name} canManageHere galleryPreview galleryPreviewLimit={3} bottomSheet={compact} triggerLabel="Ver fotos" triggerAriaLabel={`Ver fotos QC de ${row.name}`} /> : <p className="orders-qc-empty">Fotos indisponíveis.</p>}
    </section>
  </>;
  return <div className="orders-item-detail" data-detail-item-id={row.costItemId}>
    {props.readOnly ? <div><OrdersBadge tone={stage.tone}>{stage.label}</OrdersBadge></div> : <section className="orders-item-identity"><ProductCategoryMarker visualKey={row.source.visualKey} /><div><h3>{row.name}</h3>{row.source.variant && <p>{row.source.variant}</p>}<OrdersBadge tone={stage.tone}>{stage.label}</OrdersBadge></div></section>}
    {!!props.pendingArrival && <p role="status">Confirmando a chegada de {props.pendingArrival} {props.pendingArrival === 1 ? "unidade" : "unidades"}.</p>}
    {props.readOnly ? content() : <OrderItemActions row={row} data={data} disabled={props.disabled} returnTo={props.returnTo} onReceive={props.onReceive} onChanged={props.onChanged} onAddToPackage={props.onAddToPackage}>{({ originAction, secondaryActions }) => content(originAction, secondaryActions)}</OrderItemActions>}
  </div>;
}

export function OrderDetailSkeleton() {
  return <div className="orders-detail-skeleton" aria-busy="true"><LoadingStatus>Carregando detalhes do pedido…</LoadingStatus><div className="orders-detail-skeleton-identity"><Skeleton /><Skeleton /></div>{["quantities", "costs", "info", "qc"].map(section => <div key={section} className={"orders-detail-skeleton-" + section}><Skeleton /><Skeleton /></div>)}</div>;
}
