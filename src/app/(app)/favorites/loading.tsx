"use client";

import { LoadingStatus, Skeleton } from "@/components/ui/loading";
import { useWorkspace } from "@/components/workspace-provider";
import "./loading.css";

export default function FavoritesLoading() {
  const { data } = useWorkspace();
  return <section className="favorites-screen">
    <div className="page-heading"><div><h1>Favoritos</h1><Skeleton className="loading-line loading-line-wide" /></div></div>
    <LoadingStatus className="sr-only">Carregando favoritos…</LoadingStatus>
    <div className={`favorites-loading ${data.view}`} aria-hidden="true">
      {data.favorites.slice(0, 3).map(favorite => <div className="favorite favorite-card" key={favorite.id}>
        <div className="favorite-card-heading">
          <Skeleton className="category-marker" />
          <div className="favorite-heading-copy"><Skeleton className="loading-line loading-line-wide" /></div>
        </div>
        <div className="favorite-price"><Skeleton className="loading-line" /></div>
        <div className="favorite-meta"><Skeleton className="loading-line" /></div>
        <div className="favorite-actions"><Skeleton className="loading-control loading-line-wide" /></div>
      </div>)}
    </div>
  </section>;
}
