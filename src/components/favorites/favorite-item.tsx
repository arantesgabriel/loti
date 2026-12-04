"use client";
import Link from "next/link";
import { Check, Pencil, Plus } from "lucide-react";
import { Button } from "../ui/button";
import { Avatar, OpenProduct, ProductCategoryMarker } from "../shared";
import { formatMoney } from "@/lib/domain/money";
import { platformLabels, type Platform } from "@/lib/domain/urls";
import { favoriteAvatarTone } from "./favorite-people";
import type { ClientFavorite } from "./favorite-editor";

export function FavoritePurchaseAction({ favorite, inPurchase, href }: { favorite: ClientFavorite; inPurchase: boolean; href: string }) {
  return <Button asChild size="sm" variant={inPurchase ? "outline" : "soft"} className={`favorite-purchase-action${inPurchase ? " in-purchase" : ""}`}><Link href={href} aria-label={inPurchase ? `Ver compra atual com ${favorite.name}` : `Adicionar ${favorite.name} à compra`}>{inPurchase ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}<span>{inPurchase ? "Na compra" : "Compra"}</span></Link></Button>;
}

export function FavoriteItem({ favorite, ownerName, ownerLabel, isOwner, inPurchase, purchaseHref, onDetail, onEdit }: {
  favorite: ClientFavorite; ownerName: string; ownerLabel: string; isOwner: boolean; inPurchase: boolean; purchaseHref: string;
  onDetail: (trigger: HTMLButtonElement) => void; onEdit: (trigger: HTMLButtonElement) => void;
}) {
  return <article id={`favorite-${favorite.id}`} className="favorite-card" data-testid="favorite">
    <div className="favorite-card-heading">
      <ProductCategoryMarker visualKey={favorite.visualKey} />
      <div className="favorite-heading-copy">
        <button className="favorite-title" title={favorite.name} onClick={event => onDetail(event.currentTarget)}>{favorite.name}</button>
        <p className="favorite-meta">
          <span className="favorite-person-avatar" data-tone={favoriteAvatarTone(favorite.ownerId)}><Avatar name={ownerName} /></span>
          <span className="favorite-owner-name" title={ownerName}>
            <span className="sr-only">{isOwner ? "Seu favorito" : `De ${ownerName}`}</span>
            <span aria-hidden="true">{isOwner ? "Seu favorito" : ownerLabel}</span>
          </span>
          {favorite.platform && <><span aria-hidden="true">·</span><span>{platformLabels[favorite.platform as Platform] ?? "Outro"}</span></>}
        </p>
      </div>
    </div>
    <div className="favorite-card-footer">
      <div className="favorite-price">{favorite.priceCents === null ? <span className="favorite-price-missing">Preço não informado</span> : formatMoney(favorite.priceCents)}</div>
      <div className="favorite-actions">
        <OpenProduct url={favorite.url} compact className="favorite-open-action" />
        <FavoritePurchaseAction favorite={favorite} inPurchase={inPurchase} href={purchaseHref} />
        {isOwner && <Button size="icon" variant="ghost" className="favorite-edit-action" aria-label={`Editar ${favorite.name}`} title="Editar favorito" onClick={event => onEdit(event.currentTarget)}><Pencil size={17} aria-hidden="true" /></Button>}
      </div>
    </div>
  </article>;
}
