"use client";

import { LoadingStatus, Skeleton } from "@/components/ui/loading";
import { useWorkspace } from "@/components/workspace-provider";
import "@/components/favorites/favorites.css";

export default function FavoritesLoading() {
  const { data } = useWorkspace();
  return <section className="favorites-screen">
    <div className="page-heading"><div><h1>Favoritos</h1><Skeleton className="loading-line loading-line-wide" /></div></div>
    <LoadingStatus className="sr-only">Carregando favoritos…</LoadingStatus>
    <div className="favorites-browser" aria-hidden="true">
      {["all", "mine", ...data.members.filter(member => member.id !== data.currentUser.id).map(member => `person-${member.id}`)].map(id =>
        <Skeleton key={id} className="favorite-chip-skeleton" />)}
    </div>
    <div className="favorites-results-heading" aria-hidden="true">
      <div><Skeleton className="loading-line loading-line-wide" /><Skeleton className="loading-line" /></div>
    </div>
    <div className="favorites-cards-region" aria-hidden="true"><div className="favorites-content">
      {Array.from({ length: 3 }, (_, index) => <div className="favorite-card" key={index}>
        <div className="favorite-card-heading">
          <Skeleton className="category-marker" />
          <div className="favorite-heading-copy">
            <Skeleton className="loading-line favorite-title-skeleton" />
            <Skeleton className="loading-line favorite-meta-skeleton" />
          </div>
        </div>
        <div className="favorite-card-footer">
          <div className="favorite-price"><Skeleton className="loading-line" /></div>
          <div className="favorite-actions"><Skeleton className="loading-control favorite-action-skeleton" /><Skeleton className="loading-control favorite-purchase-skeleton" /></div>
        </div>
      </div>)}
    </div></div>
  </section>;
}
