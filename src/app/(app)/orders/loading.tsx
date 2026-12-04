import { OrdersListLoading } from "@/components/orders/logistics-loading";
import { Skeleton } from "@/components/ui/loading";
import "@/components/orders/orders.css";
import "@/components/orders/orders-catalog.css";

export default function OrdersLoading() {
  return <section className="orders-foundation orders-workspace" data-panel="closed">
    <div className="orders-workspace-main">
      <header className="orders-workspace-heading"><div><h1>Pedidos</h1><Skeleton className="loading-line loading-line-wide" /></div></header>
      <div className="orders-list-toolbar" aria-hidden="true"><Skeleton className="loading-control" /><Skeleton className="loading-control orders-stage-select" /><Skeleton className="loading-control" /></div>
      <div className="orders-workspace-content"><OrdersListLoading paused={false} /></div>
    </div>
  </section>;
}
