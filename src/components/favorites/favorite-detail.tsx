"use client";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { Surface } from "../ui/surface";
import { Avatar, OpenProduct, PlatformBadge, ProductCategoryMarker } from "../shared";
import { formatMoney } from "@/lib/domain/money";
import type { ClientFavorite } from "./favorite-editor";
import { FavoritePurchaseAction } from "./favorite-item";

export const qcLabels = { not_reviewed: "Não avaliado", approved: "Aprovado", rejected: "Reprovado" };

export function FavoriteDetail({ favorite, ownerName, collectionName, isOwner, inPurchase, purchaseHref, returnFocusTo, onClose, onEdit, onDelete }: {
  favorite: ClientFavorite; ownerName: string; collectionName?: string; isOwner: boolean; inPurchase: boolean; purchaseHref: string;
  returnFocusTo: { readonly current: HTMLElement | null }; onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  return <Surface sheet className="favorite-detail" title="Detalhes do favorito" open returnFocusTo={returnFocusTo} onOpenChange={open => { if (!open) onClose(); }}>
    <div className="favorite-detail-identity"><ProductCategoryMarker visualKey={favorite.visualKey} /><h2>{favorite.name}</h2></div>
    {favorite.variant && <p className="favorite-detail-variant">{favorite.variant}</p>}
    <div className="favorite-detail-price"><span className="muted">Preço de referência</span><strong>{favorite.priceCents === null ? "Preço não informado" : formatMoney(favorite.priceCents)}</strong></div>
    <dl className="favorite-detail-meta"><div><dt>Salvo por</dt><dd><Avatar name={ownerName} />{ownerName}</dd></div><div><dt>Plataforma</dt><dd><PlatformBadge platform={favorite.platform} /></dd></div><div><dt>Coleção</dt><dd>{collectionName || "Sem coleção"}</dd></div><div><dt>Avaliação QC</dt><dd><span className={`badge qc-${favorite.qcStatus}`}>{qcLabels[favorite.qcStatus]}</span></dd></div></dl>
    {favorite.notes && <section className="favorite-detail-notes"><h3>Notas</h3><p>{favorite.notes}</p></section>}
    <div className="favorite-detail-actions"><OpenProduct url={favorite.url} /><FavoritePurchaseAction favorite={favorite} inPurchase={inPurchase} href={purchaseHref} /></div>
    {isOwner && <div className="favorite-detail-maintenance"><Button variant="outline" onClick={onEdit}><Pencil size={16} aria-hidden="true" />Editar favorito</Button><Button variant="ghost" className="danger-text" onClick={onDelete}><Trash2 size={16} aria-hidden="true" />Excluir favorito</Button></div>}
  </Surface>;
}
