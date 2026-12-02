"use client";
import Link from "next/link";
import { History, ArrowUpRight, LockKeyhole } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useWorkspace } from "../workspace-provider";
import { EmptyState } from "../shared";
import { formatMoney, purchaseSummary } from "@/lib/domain/money";
import { PurchaseView } from "./purchase-screen";
import { Button } from "../ui/button";
import { LoadingStatus, PendingLabel, Skeleton } from "../ui/loading";
import {
  costRequest,
  type CostTrackingSummary,
} from "../packages/package-cost-client";
export function HistoryScreen() {
  const { data } = useWorkspace();
  const personal = data.workspaceKind === "personal";
  const [trackingData, setTrackingData] = useState<{ workspaceId: string; trackings?: CostTrackingSummary[]; error?: string } | null>(null);
  const [retryCount, retry] = useState(0);
  const [starting, setStarting] = useState<ReadonlySet<string>>(() => new Set());
  const startingRef = useRef(new Set<string>());
  const currentTrackings = trackingData?.workspaceId === data.workspaceId ? trackingData : null;
  const trackings = currentTrackings?.trackings;
  const hasHistory = data.purchases.some(purchase => purchase.status === "finalized");
  useEffect(() => {
    if (personal || !hasHistory) return;
    const request = new AbortController();
    void costRequest<CostTrackingSummary[]>("/api/packages", undefined, data.workspaceId, request.signal).then((result) => {
      if (request.signal.aborted) return;
      setTrackingData(result.ok && result.data
        ? { workspaceId: data.workspaceId, trackings: result.data }
        : { workspaceId: data.workspaceId, error: result.error ?? "Não foi possível carregar os custos." });
    });
    return () => request.abort();
  }, [data.workspaceId, hasHistory, personal, retryCount]);
  const history = data.purchases
    .filter((p) => p.status === "finalized")
    .sort((a, b) => (b.finalizedAt ?? "").localeCompare(a.finalizedAt ?? ""));
  async function startCosts(purchaseId: string) {
    const inFlight = startingRef.current;
    if (inFlight.has(purchaseId)) return;
    inFlight.add(purchaseId);
    setStarting(new Set(inFlight));
    try {
      const result = await costRequest<CostTrackingSummary[]>("/api/packages", { operation: "start", purchaseId }, data.workspaceId);
      const created = result.ok && result.data?.find(row => row.purchase.id === purchaseId);
      if (created) setTrackingData(current => current?.workspaceId === data.workspaceId && current.trackings
        ? { workspaceId: current.workspaceId, trackings: [...current.trackings.filter(row => row.purchase.id !== purchaseId), created] }
        : current);
      else toast.error(result.error ?? "Não foi possível iniciar os custos.");
    } finally {
      inFlight.delete(purchaseId);
      setStarting(new Set(inFlight));
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Histórico</h1>
          <p className="muted">{personal ? "Suas compras finalizadas neste espaço pessoal." : "As compras que vocês fizeram juntos."}</p>
        </div>
      </div>
      {!personal && hasHistory && !currentTrackings && <LoadingStatus className="sr-only">Carregando custos das compras…</LoadingStatus>}
      {currentTrackings?.error && <div className="form-error" role="alert">
        {currentTrackings.error} <Button type="button" variant="outline" size="sm" onClick={() => { setTrackingData(null); retry(count => count + 1); }}>Tentar novamente</Button>
      </div>}
      <div className="history-list">
        {history.map((p) => {
          const s = purchaseSummary(
              data.items.filter((i) => i.purchaseId === p.id),
            ),
            tracking = trackings?.find((row) => row.purchase.id === p.id);
          return (
            <article className="history-row" key={p.id}>
  <Link className="history-main" href={`/history/${p.id}`}>
    <div className="history-icon">
      <History size={24} />
    </div>

    <div>
      <h2>{p.name}</h2>

      <p className="muted">
        {p.finalizedAt &&
          new Date(p.finalizedAt).toLocaleDateString("pt-BR", {
            timeZone: "America/Sao_Paulo",
          })}{" "}
        · {s.people} {s.people === 1 ? "pessoa" : "pessoas"} ·{" "}
        {s.units} {s.units === 1 ? "unidade" : "unidades"}
      </p>

      <span className="badge">
        <LockKeyhole size={10} />
        Finalizada
      </span>
    </div>
  </Link>

  <div className="history-actions">
    <Link
      className="history-total"
      href={`/history/${p.id}`}
    >
      <strong>
        {formatMoney(s.totalCents)}

        {s.noPriceUnits > 0 && (
          <small>{s.noPriceUnits} unidades sem preço</small>
        )}
      </strong>

      <ArrowUpRight size={20} />
    </Link>

    {!personal && <div className="history-cost-action">
      {tracking ? (
        <Button asChild variant="outline" size="sm">
          <Link href={`/packages/${tracking.tracking.id}`}>
            Ver custos
          </Link>
        </Button>
      ) : trackings ? (
        <Button
          variant="outline"
          size="sm"
          aria-busy={starting.has(p.id)}
          disabled={starting.has(p.id)}
          onClick={() => void startCosts(p.id)}
        >
          <PendingLabel pending={starting.has(p.id)} label="Iniciando…">Iniciar custos</PendingLabel>
        </Button>
      ) : !currentTrackings?.error && <Skeleton className="loading-line" />}
    </div>}
  </div>
</article>
          );
        })}
      </div>
      {!history.length && (
        <EmptyState
          icon={History}
          title="Cada compra, uma história"
          description="Quando você finalizar uma compra, ela fica guardada aqui com todos os detalhes."
        />
      )}
    </>
  );
}
export function HistoricalPurchase({ id }: { id: string }) {
  const { data } = useWorkspace();
  const purchase = data.purchases.find(
    (p) => p.id === id && p.status === "finalized",
  );
  return purchase ? (
    <PurchaseView key={id} purchase={purchase} />
  ) : (
    <EmptyState
      title="Compra não encontrada"
      description="Volte ao histórico para encontrar uma compra finalizada."
    />
  );
}
