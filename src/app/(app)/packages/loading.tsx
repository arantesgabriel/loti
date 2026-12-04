import { PackagesListLoading } from "@/components/orders/logistics-loading";
import { Skeleton } from "@/components/ui/loading";
import "@/components/orders/orders.css";

export default function PackagesLoading() {
  return <section className="orders-package-list">
    <header className="orders-package-heading"><div><h1>Pacotes</h1><Skeleton className="loading-line loading-line-wide" /></div></header>
    <div className="orders-package-tools" aria-hidden="true">
      <Skeleton className="loading-control" />
      <div className="orders-package-filter-menu"><Skeleton className="loading-control" /></div>
      <div className="orders-package-sort"><Skeleton className="loading-line" /></div>
      <div className="orders-package-mobile-filter"><Skeleton className="loading-line" /></div>
    </div>
    <PackagesListLoading paused={false} />
  </section>;
}
