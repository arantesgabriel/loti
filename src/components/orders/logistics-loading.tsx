import { LoadingStatus, Skeleton } from "@/components/ui/loading";

export function OrdersListLoading({ paused }: { paused: boolean }) {
  return <>
    <LoadingStatus className={paused ? undefined : "sr-only"}>{paused ? "Aguardando conexão para carregar os pedidos…" : "Carregando pedidos…"}</LoadingStatus>
    <table className="orders-catalog-table" aria-hidden="true">
      <thead><tr>{Array.from({ length: 5 }, (_, index) => <th key={index}><Skeleton className="loading-line" /></th>)}</tr></thead>
      <tbody>{Array.from({ length: 3 }, (_, index) => <tr key={index} className="orders-catalog-row">
        <td className="orders-catalog-product">
          <div className="orders-package-identity"><Skeleton className="orders-package-symbol" /><Skeleton className="loading-line loading-line-wide" /></div>
        </td>
        <td className="orders-catalog-stage"><Skeleton className="loading-line" /></td>
        <td className="orders-catalog-units"><Skeleton className="loading-line" /></td>
        <td className="orders-catalog-cost"><Skeleton className="loading-line" /></td>
        <td className="orders-catalog-action"><Skeleton className="loading-line" /></td>
      </tr>)}</tbody>
    </table>
  </>;
}

export function PackagesListLoading({ paused }: { paused: boolean }) {
  return <>
    <LoadingStatus className={paused ? undefined : "sr-only"}>{paused ? "Aguardando conexão para carregar os pacotes…" : "Carregando pacotes…"}</LoadingStatus>
    <div className="orders-package-table" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => <div key={index} className="orders-package-card">
        <div className="orders-package-identity"><Skeleton className="orders-package-symbol" /><Skeleton className="loading-line loading-line-wide" /></div>
        <div className="orders-package-logistics"><Skeleton className="orders-package-stage" /></div>
        <div className="orders-package-finance"><Skeleton className="loading-line" /><Skeleton className="loading-line loading-line-wide" /></div>
        <div className="orders-package-open"><Skeleton className="loading-line" /></div>
      </div>)}
    </div>
  </>;
}
