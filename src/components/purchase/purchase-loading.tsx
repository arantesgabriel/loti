import { LoadingStatus, Skeleton } from "@/components/ui/loading";

export function PurchaseLoading({ history = false, hasPurchase = true }: { history?: boolean; hasPurchase?: boolean }) {
  return <>
    <div className="page-heading purchase-heading"><div>
      {history ? <Skeleton className="loading-line loading-line-wide" /> : <h1>Compra atual</h1>}
      <Skeleton className="loading-line loading-line-wide" />
    </div></div>
    <LoadingStatus className="sr-only">{history ? "Carregando compra finalizada…" : "Carregando compra atual…"}</LoadingStatus>
    {hasPurchase && <div aria-hidden="true">
      <div className="purchase-summary">
        <div className="progress-panel"><Skeleton className="loading-line loading-line-wide" /><Skeleton className="loading-control" /></div>
        <div className="total-panel"><Skeleton className="loading-line" /><Skeleton className="loading-control" /></div>
      </div>
      <div className="purchase-group">
        {Array.from({ length: 3 }, (_, index) => <div className="purchase-row" key={index}>
          <div className="purchase-row-main"><Skeleton className="category-marker" /><Skeleton className="loading-line loading-line-wide" /></div>
          <div className="purchase-row-cost"><Skeleton className="loading-line" /></div>
        </div>)}
      </div>
    </div>}
  </>;
}
