"use client";

import { LoadingStatus, Skeleton } from "@/components/ui/loading";
import { useWorkspace } from "@/components/workspace-provider";

export default function HistoryLoading() {
  const { data } = useWorkspace();
  return <>
    <div className="page-heading"><div><h1>Histórico</h1><Skeleton className="loading-line loading-line-wide" /></div></div>
    <LoadingStatus className="sr-only">Carregando histórico…</LoadingStatus>
    <div className="history-list" aria-hidden="true">
      {data.purchases.filter(purchase => purchase.status === "finalized").slice(0, 3).map(purchase => <div key={purchase.id} className="history-row">
        <div className="history-main"><Skeleton className="history-icon" /><Skeleton className="loading-line loading-line-wide" /></div>
        <div className="history-actions"><Skeleton className="loading-line" /><Skeleton className="loading-control loading-line-wide" /></div>
      </div>)}
    </div>
  </>;
}
