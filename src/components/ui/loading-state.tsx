import "./loading-state.css";
import { LoadingIndicator, LoadingStatus, Skeleton } from "./loading";

export function LoadingState({ label, rows = 0 }: { label: string; rows?: number }) {
  return <span className="loti-loading">
    <LoadingStatus>{rows === 0 && <LoadingIndicator />}{label}</LoadingStatus>
    {rows > 0 && <span className="loti-loading-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => <span className="loti-loading-row" key={index}>
        <Skeleton className="loti-loading-marker" />
        <span className="loti-loading-lines"><Skeleton /><Skeleton /></span>
        <Skeleton className="loti-loading-value" />
      </span>)}
    </span>}
  </span>;
}
