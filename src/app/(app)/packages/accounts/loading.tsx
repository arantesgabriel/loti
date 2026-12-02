import { LoadingStatus, Skeleton } from "@/components/ui/loading";
import "@/components/packages/hubbuy-accounts.css";

export default function HubBuyAccountsLoading() {
  return <>
    <div className="page-heading"><div><h1>Contas HubBuy</h1><Skeleton className="loading-line loading-line-wide" /></div></div>
    <LoadingStatus className="sr-only">Carregando contas HubBuy…</LoadingStatus>
    <div className="hubbuy-workspace" aria-hidden="true">
      <div className="hubbuy-account-picker">
        <Skeleton className="loading-line loading-line-wide" />
        <div className="hubbuy-account-list">
          {Array.from({ length: 2 }, (_, index) => <div key={index} className="hubbuy-account-option">
            <Skeleton className="hubbuy-account-avatar" />
            <div className="hubbuy-account-option-copy"><Skeleton className="loading-line loading-line-wide" /><Skeleton className="loading-line" /></div>
          </div>)}
        </div>
      </div>
      <div className="hubbuy-account-overview">
        <div className="hubbuy-account-header">
          <Skeleton className="hubbuy-account-avatar hubbuy-account-avatar-large" />
          <div className="hubbuy-account-identity"><Skeleton className="loading-line loading-line-wide" /></div>
        </div>
        <Skeleton className="hubbuy-balance-card loading-hubbuy-balance" />
      </div>
    </div>
  </>;
}
