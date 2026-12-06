"use client";

import { LoadingStatus, Skeleton } from "@/components/ui/loading";
import { PackagesListLoading } from "./logistics-loading";

import Link from "next/link";
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowDown, ChevronDown, ChevronRight, CircleAlert, ListFilter, Package, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrdersBottomSheet } from "@/components/orders/orders-workspace";
import { logisticsQuery } from "./logistics-query";
import { formatMoney } from "@/lib/domain/money";
import { useWorkspace } from "@/components/workspace-provider";
import type { listLogisticsPackages, PackageListQuery } from "@/lib/domain/logistics-package-list";
import "./orders.css";

type PackageList = Awaited<ReturnType<typeof listLogisticsPackages>>;
type MobileStageFilter = "all" | "preparing" | "sent" | "received";

const sortOptions: { value: PackageListQuery["sort"]; label: string }[] = [
  { value: "recent", label: "Mais recentes" },
  { value: "oldest", label: "Mais antigos" },
  { value: "name_asc", label: "Nome (A–Z)" },
  { value: "name_desc", label: "Nome (Z–A)" },
];

function listQueryString(query: PackageListQuery) {
  const params = new URLSearchParams();
  if (query.filter !== "all") params.set("filter", query.filter);
  if (query.pendingOnly) params.set("pendingOnly", "true");
  if (query.search) params.set("search", query.search);
  if (query.sort !== "recent") params.set("sort", query.sort);
  if (query.page) params.set("page", String(query.page));
  return params.toString();
}

function packageListHref(query: PackageListQuery) {
  const search = listQueryString(query);
  return search ? `/packages?${search}` : "/packages";
}

export function LogisticsPackagesScreen({ initialQuery }: { initialQuery: PackageListQuery }) {
  const { data: workspace } = useWorkspace();
  const [queryState, setQueryState] = useState(initialQuery);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [filterDraft, setFilterDraft] = useState<{ filter: MobileStageFilter; pendingOnly: boolean }>({ filter: "all", pendingOnly: false });
  const query = listQueryString({ ...queryState, search: queryState.search.trim() });
  const list = useQuery({
    ...logisticsQuery<PackageList>(workspace.currentUser.id, workspace.workspaceId, "packages", "/api/logistics/packages", query, "Não foi possível carregar os pacotes."),
    placeholderData: keepPreviousData,
  });
  const { data, isPending: loading } = list;
  const error = list.error?.message;
  const listHref = packageListHref(queryState);
  const scrollKey = `loti:packages-scroll:${workspace.workspaceId}:${listHref}`;

  useEffect(() => {
    if (!data || list.isPlaceholderData) return;
    const saved = sessionStorage.getItem(scrollKey);
    if (saved === null) return;
    const frame = requestAnimationFrame(() => {
      sessionStorage.removeItem(scrollKey);
      window.scrollTo({ top: Number(saved), behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [data, list.isPlaceholderData, scrollKey]);

  function rememberScroll() {
    sessionStorage.setItem(scrollKey, String(window.scrollY));
  }

  function updateQuery(next: PackageListQuery) {
    setQueryState(next);
    const href = packageListHref(next);
    window.history.replaceState(null, "", href);
  }

  function updateFilter(filter: PackageListQuery["filter"]) {
    updateQuery({ ...queryState, filter, page: 0 });
  }

  function updatePendingOnly(pendingOnly: boolean) {
    updateQuery({ ...queryState, pendingOnly, page: 0 });
  }

  function chooseQuickFilter(filter: PackageListQuery["filter"]) {
    updateQuery({ ...queryState, filter, pendingOnly: false, page: 0 });
  }

  function openMobileFilters() {
    const stage = ["preparing", "sent", "received"].includes(queryState.filter) ? queryState.filter as MobileStageFilter : "all";
    setFilterDraft({ filter: stage, pendingOnly: queryState.pendingOnly || queryState.filter === "pending" });
    setFilterOpen(true);
  }

  function applyMobileFilters() {
    updateQuery({ ...queryState, filter: filterDraft.filter, pendingOnly: filterDraft.pendingOnly, page: 0 });
    setFilterOpen(false);
  }

  const rows = data?.rows ?? [];
  const counts = data?.counts;
  const showSentFilter = (counts?.sent ?? 0) > 0 || filterDraft.filter === "sent";
  const renderCount = (key: keyof PackageList["counts"]) => counts?.[key] ?? (loading ? <Skeleton className="loading-count" /> : null);
  const filtered = queryState.filter !== "all" || queryState.pendingOnly || !!queryState.search;
  const activeFilters = Number(queryState.filter !== "all" && queryState.filter !== "pending")
    + Number(queryState.pendingOnly || queryState.filter === "pending");
  const emptySearch = !!queryState.search.trim();
  const emptyReceived = !emptySearch && queryState.filter === "received";
  const currentSort = sortOptions.find(option => option.value === queryState.sort)?.label ?? "Mais recentes";

  return (
    <section className="orders-package-list" aria-labelledby="packages-heading">
      <header className="orders-package-heading">
        <div>
          <h1 id="packages-heading">Pacotes</h1>
          <p>{workspace.workspaceKind === "personal" ? "Seus envios e custos em um só lugar." : "Envios e custos do grupo em um só lugar."}</p>
        </div>
        <Button asChild className="orders-package-create">
          <Link href="/orders"><Plus size={17} aria-hidden="true" /> Montar pacote</Link>
        </Button>
      </header>

      <div className="orders-package-tools">
        <label className="orders-package-search">
          <Search size={19} aria-hidden="true" />
          <span className="sr-only">Buscar pacote</span>
          <input
            type="search"
            value={queryState.search}
            placeholder="Buscar pacote..."
            onChange={event => updateQuery({ ...queryState, search: event.target.value, page: 0 })}
          />
        </label>
        <details className="orders-package-filter-menu">
          <summary><ListFilter size={19} aria-hidden="true" /><span>Filtros</span><ChevronDown size={15} aria-hidden="true" /></summary>
          <div className="orders-package-filter-popover">
            <label>
              Situação
              <select value={queryState.filter === "pending" ? "all" : queryState.filter} onChange={event => updateFilter(event.target.value as PackageListQuery["filter"])}>
                <option value="all">Todas as situações</option>
                <option value="preparing">Em montagem</option>
                <option value="sent">A caminho</option>
                <option value="received">Recebidos</option>
              </select>
            </label>
            <label className="orders-package-pending-option">
              <input type="checkbox" checked={queryState.pendingOnly || queryState.filter === "pending"} onChange={event => {
                if (queryState.filter === "pending") updateQuery({ ...queryState, filter: "all", pendingOnly: event.target.checked, page: 0 });
                else updatePendingOnly(event.target.checked);
              }} />
              <span>Somente com pendências</span>
            </label>
            <Button type="button" variant="outline" onClick={() => updateQuery({ ...queryState, filter: "all", pendingOnly: false, search: "", page: 0 })}>Limpar filtros</Button>
          </div>
        </details>
        <button className="orders-package-mobile-filter" type="button" onClick={openMobileFilters} aria-haspopup="dialog" aria-expanded={filterOpen} data-active={activeFilters > 0}>
          <ListFilter size={18} aria-hidden="true" /><span>Filtros{activeFilters > 0 && ` · ${activeFilters}`}</span>
        </button>
        <button type="button" className="orders-package-mobile-sort" onClick={() => setSortOpen(true)} aria-haspopup="dialog" aria-expanded={sortOpen} aria-label={`Ordenar pacotes. Ordem atual: ${currentSort}`}>
          <ArrowDown size={17} aria-hidden="true" /><span>Ordenar</span>
        </button>
        <label className="orders-package-sort">
          <ArrowDown size={17} aria-hidden="true" />
          <span>Ordenar</span>
          <select aria-label="Ordenar pacotes" value={queryState.sort} onChange={event => updateQuery({ ...queryState, sort: event.target.value as PackageListQuery["sort"], page: 0 })}>
            {sortOptions.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>

      <nav className="orders-package-counts" aria-label="Filtros rápidos de pacotes">
        <button type="button" className={queryState.filter === "all" && !queryState.pendingOnly ? "selected" : ""} onClick={() => chooseQuickFilter("all")} aria-pressed={queryState.filter === "all" && !queryState.pendingOnly}>
          <span>Todos</span><strong>{renderCount("all")}</strong>
        </button>
        <button type="button" className={queryState.pendingOnly || queryState.filter === "pending" ? "selected" : ""} onClick={() => chooseQuickFilter("pending")} aria-pressed={queryState.pendingOnly || queryState.filter === "pending"}>
          <span className="orders-package-count-dot" aria-hidden="true" />
          <span>Com pendências</span><strong>{renderCount("pending")}</strong>
        </button>
        <button type="button" className={queryState.filter === "preparing" ? "selected" : ""} onClick={() => chooseQuickFilter("preparing")} aria-pressed={queryState.filter === "preparing"}>
          <span>Em montagem</span><strong>{renderCount("preparing")}</strong>
        </button>
        <button type="button" className={queryState.filter === "received" ? "selected" : ""} onClick={() => chooseQuickFilter("received")} aria-pressed={queryState.filter === "received"}>
          <span>Recebidos</span><strong>{renderCount("received")}</strong>
        </button>
      </nav>

      {!loading && error && (
        <div className="orders-request-error">
          <p role="alert" className="form-error">{error}</p>
          <Button type="button" variant="outline" onClick={() => void list.refetch()}>Tentar novamente</Button>
        </div>
      )}
      {loading && <PackagesListLoading paused={list.isPaused} />}
      {data && list.isPaused ? <LoadingStatus>Aguardando conexão…</LoadingStatus>
        : (list.isPlaceholderData || list.isRefetching) && <LoadingStatus className="loading-refresh">Atualizando pacotes…</LoadingStatus>}

      {!list.isPlaceholderData && !list.isError && data && !rows.length && (
        <div className="orders-package-empty">
          {emptyReceived && <span className="orders-package-symbol" aria-hidden="true"><Package size={21} /></span>}
          <h2>{emptySearch ? "Nenhum pacote encontrado" : emptyReceived ? "Nenhum pacote recebido" : filtered ? "Nenhum pacote com esses filtros" : "Nenhum pacote por aqui ainda"}</h2>
          <p>{emptySearch ? "Busque pelo nome de outro pacote." : emptyReceived ? "Os pacotes aparecem aqui depois que você registra o recebimento." : filtered ? "Altere os filtros para ver outros pacotes." : "Monte um pacote com unidades disponíveis em Pedidos."}</p>
          {filtered && <div><Button type="button" variant="outline" onClick={() => updateQuery({
            ...queryState, filter: "all", pendingOnly: false, search: emptySearch ? "" : queryState.search, page: 0,
          })}>{emptySearch ? "Limpar busca e filtros" : "Ver todos os pacotes"}</Button></div>}
        </div>
      )}

      <div className="orders-package-table-wrap" aria-busy={list.isFetching}>
        {!!rows.length && <div className="orders-package-table-head" aria-hidden="true"><span>Pacote</span><span>Logística</span><span>Custo</span><span>Financeiro</span><span /></div>}
        <div className="orders-package-table" inert={list.isPlaceholderData}>
          {rows.map(row => {
            const detailHref = `/packages/detail/${encodeURIComponent(row.pkg.id)}?returnTo=${encodeURIComponent(listHref)}`;
            const logisticsLabel = row.pkg.stage === "received" ? "Recebido" : row.pkg.stage === "sent" ? "A caminho" : "Em montagem";
            const logisticsClass = row.pkg.stage === "received" ? "received" : "preparing";
            const secondary = row.pkg.weightGrams
              ? `${row.unitCount} unidades · ${new Intl.NumberFormat("pt-BR").format(row.pkg.weightGrams)} g`
              : row.productCount ? `${row.productCount} ${row.productCount === 1 ? "produto" : "produtos"} · ${row.unitCount} unidades` : `${row.unitCount} unidades`;
            const financialActions = row.pendingActions.filter(action => action.kind !== "logistics" && action.key !== "close-financial");
            const nextAction = financialActions[0];
            const hasCustomsAndRepayments = financialActions.some(action => action.key.startsWith("customs:"))
              && financialActions.some(action => action.key === "freight:settlement");
            const financeState = row.pkg.financialClosedAt ? "Financeiro encerrado" : nextAction ? "Financeiro pendente" : "Sem pendências financeiras";
            return (
              <article className="orders-package-card" key={row.pkg.id} data-has-pending={row.pendingActions.length > 0}>
                <div className="orders-package-identity">
                  <span className="orders-package-symbol" aria-hidden="true"><Package size={21} strokeWidth={1.8} /></span>
                  <div>
                    <Link className="orders-package-name" href={detailHref} onNavigate={rememberScroll}>{row.pkg.name}</Link>
                    <p>{secondary}</p>
                    {row.pkg.reviewState === "pending_review" && <p className="orders-package-review">Pacote precisa de confirmação</p>}
                  </div>
                </div>
                <div className="orders-package-logistics">
                  <span className="orders-package-mobile-column">Logística</span>
                  <span className={`orders-package-stage ${logisticsClass}`}>{logisticsLabel}</span>
                </div>
                <div className="orders-package-list-cost">
                  <span className="orders-package-mobile-column">Custo</span>
                  <strong>{row.costSummary.hasKnownCost ? formatMoney(row.costSummary.knownCents) : "Não informado"}</strong>
                  {row.costSummary.hasKnownCost && <span>{row.costSummary.complete ? "Completo" : "Custo parcial"}</span>}
                </div>
                <div className="orders-package-finance" data-pending={!!nextAction} title={financialActions.map(action => action.label).join(" · ") || undefined}>
                  {nextAction && <CircleAlert size={15} aria-hidden="true" />}
                  <div>
                    <strong>{financeState}</strong>
                    {nextAction && <p>{hasCustomsAndRepayments ? "Receita e repasses" : nextAction.label}</p>}
                  </div>
                </div>
                <div className="orders-package-open">
                  <Button variant="outline" asChild><Link href={detailHref} onNavigate={rememberScroll} aria-label={`Abrir pacote ${row.pkg.name}`}><ChevronRight size={17} aria-hidden="true" /></Link></Button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {!list.isPlaceholderData && (data?.pagination.total ?? 0) > 20 && (
        <nav className="orders-pagination" aria-label="Páginas de pacotes">
          <Button variant="outline" disabled={!queryState.page} onClick={() => updateQuery({ ...queryState, page: queryState.page - 1 })}>Anterior</Button>
          <span>{queryState.page + 1} / {Math.ceil((data?.pagination.total ?? 0) / 20)}</span>
          <Button variant="outline" disabled={!data?.pagination.hasMore} onClick={() => updateQuery({ ...queryState, page: queryState.page + 1 })}>Próxima</Button>
        </nav>
      )}

      <OrdersBottomSheet title="Filtros" open={filterOpen} onOpenChange={setFilterOpen} className="orders-package-filter-sheet">
        <div className="orders-package-sheet-content">
          <fieldset className="orders-package-sheet-stages">
            <legend>Situação</legend>
            <label><input type="radio" name="package-stage-filter" value="all" checked={filterDraft.filter === "all"} onChange={() => setFilterDraft({ ...filterDraft, filter: "all" })} /><span>Todos os pacotes</span><strong>{renderCount("all")}</strong></label>
            <label><input type="radio" name="package-stage-filter" value="preparing" checked={filterDraft.filter === "preparing"} onChange={() => setFilterDraft({ ...filterDraft, filter: "preparing" })} /><span>Em montagem</span><strong>{renderCount("preparing")}</strong></label>
            {showSentFilter && <label><input type="radio" name="package-stage-filter" value="sent" checked={filterDraft.filter === "sent"} onChange={() => setFilterDraft({ ...filterDraft, filter: "sent" })} /><span>A caminho</span><strong>{renderCount("sent")}</strong></label>}
            <label><input type="radio" name="package-stage-filter" value="received" checked={filterDraft.filter === "received"} onChange={() => setFilterDraft({ ...filterDraft, filter: "received" })} /><span>Recebidos</span><strong>{renderCount("received")}</strong></label>
          </fieldset>
          <div className="orders-package-sheet-pending">
            <label htmlFor="packages-pending-only"><span>Com pendências</span><span>Mostrar apenas pacotes com pendências</span></label>
            <input id="packages-pending-only" type="checkbox" role="switch" checked={filterDraft.pendingOnly} onChange={event => setFilterDraft({ ...filterDraft, pendingOnly: event.target.checked })} />
          </div>
          <div className="orders-package-sheet-actions">
            <Button type="button" variant="outline" onClick={() => setFilterDraft({ filter: "all", pendingOnly: false })}>Limpar</Button>
            <Button type="button" onClick={applyMobileFilters}>Aplicar filtros</Button>
          </div>
        </div>
      </OrdersBottomSheet>

      <OrdersBottomSheet title="Ordenar pacotes" open={sortOpen} onOpenChange={setSortOpen} className="orders-package-sort-sheet">
        <fieldset className="orders-package-sheet-sort-options">
          <legend className="sr-only">Ordenar pacotes</legend>
          {sortOptions.map(option => (
            <label key={option.value}>
              <input type="radio" name="package-sort" value={option.value} checked={queryState.sort === option.value} onChange={() => {
                updateQuery({ ...queryState, sort: option.value, page: 0 });
                setSortOpen(false);
              }} />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>
      </OrdersBottomSheet>
    </section>
  );
}
