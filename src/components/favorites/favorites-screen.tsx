"use client";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Folder, Pencil, Plus, Users } from "lucide-react";
import { Button } from "../ui/button";
import { Confirm } from "../ui/surface";
import { Avatar, EmptyState } from "../shared";
import { useWorkspace } from "../workspace-provider";
import { platforms } from "@/lib/domain/urls";
import { normalizeText } from "@/lib/domain/categories";
import { FavoriteEditor, type ClientFavorite } from "./favorite-editor";
import { CollectionEditor } from "./collections";
import { compactPersonNames, favoriteAvatarTone } from "./favorite-people";
import { FavoriteItem } from "./favorite-item";
import { FavoriteDetail, qcLabels } from "./favorite-detail";
import { ActiveFilterSummary, FavoritesToolbar, type FavoriteFilters } from "./favorites-toolbar";
import { favoritePurchaseHref } from "./favorite-navigation";
import { ContextHelp } from "../onboarding/context-help";
import type { ClientData } from "@/lib/domain/services";
import "./favorites.css";

export function FavoritesScreen() {
  const { data, busy } = useWorkspace();
  const params = useSearchParams();
  const [filters, setFilters] = useState(false);
  const [editor, setEditor] = useState<ClientFavorite | "new" | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [remove, setRemove] = useState<ClientFavorite | null>(null);
  const [collectionEditor, setCollectionEditor] = useState<ClientData["collections"][number] | "new" | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null), resultsHeading = useRef<HTMLHeadingElement>(null);
  const focusTarget = useMemo(() => ({ get current() { return returnFocus.current?.isConnected ? returnFocus.current : resultsHeading.current; } }), []);
  const collectionId = params.get("collection") ?? "";
  const requestedPerson = data.members.find(member => member.id === params.get("person"));
  const mine = params.get("mine") === "1" || requestedPerson?.id === data.currentUser.id;
  const values: FavoriteFilters = {
    q: params.get("q") ?? "", mine: mine ? "1" : "",
    person: mine ? "" : requestedPerson?.id ?? "",
    platform: platforms.some(platform => platform === params.get("platform")) ? params.get("platform")! : "",
    qc: Object.hasOwn(qcLabels, params.get("qc") ?? "") ? params.get("qc")! : "",
    price: ["yes", "no"].includes(params.get("price") ?? "") ? params.get("price")! : "",
    collection: collectionId === "none" || data.collections.some(collection => collection.id === collectionId) ? collectionId : "",
  };
  function updateFilters(patch: Partial<FavoriteFilters>) {
    const query = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) { if (value) query.set(key, value); else query.delete(key); }
    window.history.replaceState(null, "", "/favorites" + (query.size ? "?" + query : ""));
  }
  function closeCollection() {
    setCollectionEditor(null);
    if (params.get("newCollection") === "1") {
      const query = new URLSearchParams(window.location.search);
      query.delete("newCollection");
      window.history.replaceState(null, "", "/favorites" + (query.size ? "?" + query : ""));
    }
  }
  const members = useMemo(() => new Map(data.members.map(member => [member.id, member])), [data.members]);
  const names = useMemo(() => compactPersonNames(data.members), [data.members]);
  const collection = data.collections.find(collection => collection.id === values.collection);
  const context = values.mine ? "Meus favoritos" : values.person ? `Favoritos de ${requestedPerson?.name}` : "Todos os favoritos";
  const detail = data.favorites.find(favorite => favorite.id === detailId);
  const activePurchase = data.purchases.find(purchase => purchase.status === "active");
  const inPurchase = new Set(data.items.filter(item => item.purchaseId === activePurchase?.id && item.sourceFavoriteId).map(item => item.sourceFavoriteId));
  const results = data.favorites.filter(favorite =>
    (!values.mine || favorite.ownerId === data.currentUser.id) && (!values.person || favorite.ownerId === values.person) &&
    (!values.platform || favorite.platform === values.platform) && (!values.qc || favorite.qcStatus === values.qc) &&
    (!values.collection || (values.collection === "none" ? !favorite.collectionId : favorite.collectionId === values.collection)) &&
    (!values.price || (values.price === "yes" ? favorite.priceCents !== null : favorite.priceCents === null)) &&
    (!values.q || normalizeText([favorite.name, favorite.variant, favorite.notes].join(" ")).includes(normalizeText(values.q))));
  const returnQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) returnQuery.set(key, value);
  const returnPath = "/favorites" + (returnQuery.size ? "?" + returnQuery : "");
  const purchaseHref = (favorite: ClientFavorite) => favoritePurchaseHref(inPurchase.has(favorite.id) ? null : favorite.id, `${returnPath}#favorite-${favorite.id}`);
  const queryNewCollection = params.get("newCollection") === "1";
  const hasCriteria = Object.values(values).some(Boolean);
  function openNew(trigger: HTMLElement) { returnFocus.current = trigger; setEditor("new"); }
  function fallbackFocus() { if (!returnFocus.current?.isConnected) returnFocus.current = resultsHeading.current; }

  return <section className="favorites-screen">
    <div className="page-heading favorites-header">
      <div><h1>Favoritos</h1><p className="muted">{data.workspaceKind === "personal" ? "Seus produtos salvos, organizados do seu jeito." : "Produtos salvos pelo grupo, organizados do seu jeito."}</p></div>
      <ContextHelp kind="favorites" onAction={() => { returnFocus.current = resultsHeading.current; setEditor("new"); }} active={!!editor || !!detail || !!remove || !!collectionEditor || queryNewCollection} />
      <Button className="favorites-heading-add" onClick={event => openNew(event.currentTarget)} aria-label="Novo favorito"><Plus size={19} aria-hidden="true" />Novo favorito</Button>
    </div>
    <Button className="favorites-mobile-add" onClick={event => openNew(event.currentTarget)} aria-label="Novo favorito"><Plus size={24} aria-hidden="true" /></Button>
    <PeopleRail names={names} values={values} onChange={updateFilters} />
    <div className="favorites-results-heading"><div><h2 ref={resultsHeading} tabIndex={-1}>{context}</h2><p className="muted" role="status">{results.length} {results.length === 1 ? "produto" : "produtos"}</p></div></div>
    {(data.favorites.length > 0 || hasCriteria) && <><FavoritesToolbar values={values} open={filters} onToggle={() => setFilters(!filters)} onChange={updateFilters} onNewCollection={() => setCollectionEditor("new")} /><ActiveFilterSummary values={values} onChange={updateFilters} /></>}
    {collection && <div className="favorites-collection-heading">
      <div><h3><Folder size={17} aria-hidden="true" />{collection.name}</h3><p className="muted">{collection.ownerId === data.currentUser.id ? "Sua coleção" : "De " + (data.members.find(member => member.id === collection.ownerId)?.name ?? "Participante")}</p></div>
      {collection.ownerId === data.currentUser.id && <Button size="sm" variant="ghost" onClick={() => setCollectionEditor(collection)}><Pencil size={15} aria-hidden="true" />Editar coleção</Button>}
    </div>}
    <div className="favorites-cards-region"><div className="favorites-content" data-testid="favorites-content">
      {results.map(favorite => {
        const ownerName = members.get(favorite.ownerId)?.name ?? "Participante";
        const name = names.get(favorite.ownerId);
        const ownerLabel = name ? [name.first, name.suffix].filter(Boolean).join(" ") : ownerName;
        return <FavoriteItem key={favorite.id} favorite={favorite} ownerName={ownerName} ownerLabel={ownerLabel}
          isOwner={favorite.ownerId === data.currentUser.id} inPurchase={inPurchase.has(favorite.id)} purchaseHref={purchaseHref(favorite)}
          onDetail={trigger => { returnFocus.current = trigger; setDetailId(favorite.id); }}
          onEdit={trigger => { returnFocus.current = trigger; setEditor(favorite); }} />;
      })}
    </div></div>
    {!results.length && <EmptyState icon={Bookmark} title={hasCriteria ? "Nenhum favorito por aqui" : "Seu próximo achado começa aqui"} description={hasCriteria ? "Ajuste a busca ou os filtros para encontrar o que procura." : data.workspaceKind === "personal" ? "Salve produtos e organize coleções que só você pode acessar." : "Salve um produto pelo link e compartilhe seus achados com o grupo."}>{hasCriteria ? <Button variant="outline" onClick={() => updateFilters({ q: "", mine: "", person: "", platform: "", qc: "", price: "", collection: "" })}>Ver todos os favoritos</Button> : <Button className="favorites-empty-create" onClick={event => openNew(event.currentTarget)}><Plus size={18} aria-hidden="true" />Novo favorito</Button>}</EmptyState>}
    {editor && <FavoriteEditor key={editor === "new" ? "new" : editor.id} favorite={editor === "new" ? undefined : editor} initialCollectionId={collection?.ownerId === data.currentUser.id ? collection.id : ""} returnFocusTo={focusTarget} onClose={() => { fallbackFocus(); setEditor(null); }} onExisting={favorite => { setEditor(null); setDetailId(favorite.id); }} />}
    {detail && <FavoriteDetail favorite={detail} ownerName={data.members.find(member => member.id === detail.ownerId)?.name ?? "Participante"} collectionName={data.collections.find(collection => collection.id === detail.collectionId)?.name} isOwner={detail.ownerId === data.currentUser.id} inPurchase={inPurchase.has(detail.id)} purchaseHref={purchaseHref(detail)} returnFocusTo={focusTarget} onClose={() => { fallbackFocus(); setDetailId(null); }} onEdit={() => { setEditor(detail); setDetailId(null); }} onDelete={() => setRemove(detail)} />}
    <FavoriteDelete favorite={remove} onClose={() => setRemove(null)} onDeleted={() => { returnFocus.current = resultsHeading.current; setDetailId(null); setRemove(null); }} busy={busy} />
    {(collectionEditor || queryNewCollection) && <CollectionEditor key={typeof collectionEditor === "object" && collectionEditor ? collectionEditor.id : "new"} collection={typeof collectionEditor === "object" && collectionEditor ? collectionEditor : undefined} onClose={closeCollection} />}
  </section>;
}

function FavoriteDelete({ favorite, onClose, onDeleted, busy }: { favorite: ClientFavorite | null; onClose: () => void; onDeleted: () => void; busy: boolean }) {
  const { mutate } = useWorkspace();
  return <Confirm open={!!favorite} onOpenChange={open => { if (!open && !busy) onClose(); }} title="Excluir favorito?" description="Os itens já adicionados às compras continuam salvos." label="Excluir favorito" danger busy={busy} onConfirm={async () => { if (favorite && await mutate("favorite.delete", undefined, favorite.id, "Favorito excluído")) onDeleted(); }} />;
}

function PeopleRail({ names, values, onChange }: { names: ReturnType<typeof compactPersonNames>; values: FavoriteFilters; onChange: (patch: Partial<FavoriteFilters>) => void }) {
  const { data } = useWorkspace();
  const rail = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  const active = values.mine ? "mine" : values.person ? "person" : "all";
  const people = data.members.filter(member => member.id !== data.currentUser.id);
  const counts = useMemo(() => {
    const totals = new Map<string, number>();
    for (const favorite of data.favorites) totals.set(favorite.ownerId, (totals.get(favorite.ownerId) ?? 0) + 1);
    return totals;
  }, [data.favorites]);

  useLayoutEffect(() => {
    const element = rail.current;
    const option = selected.current;
    if (!element || !option) return;
    const viewport = element.getBoundingClientRect();
    const chip = option.getBoundingClientRect();
    if (chip.left < viewport.left + 2) element.scrollLeft += chip.left - viewport.left - 2;
    else if (chip.right > viewport.right - 2) element.scrollLeft += chip.right - viewport.right + 2;
  }, [active, values.person]);

  return <div className="favorites-browser" ref={rail} role="group" aria-label="Filtrar favoritos por pessoa">
    {([["all", "Todos", Users, data.favorites.length], ["mine", "Meus", Bookmark, counts.get(data.currentUser.id) ?? 0]] as const).map(([key, label, Icon, count]) =>
      <button key={key} ref={active === key ? selected : undefined} type="button" className="favorite-mode" aria-pressed={active === key} onClick={() => onChange({ mine: key === "mine" ? "1" : "", person: "" })}>
        <Icon size={16} aria-hidden="true" /><span>{label}</span><small>{count}</small>
      </button>)}
    {people.length > 0 && <span className="favorites-browser-divider" aria-hidden="true" />}
    {people.map(member => {
      const count = counts.get(member.id) ?? 0;
      const name = names.get(member.id)!;
      const pressed = values.person === member.id;
      const label = name.suffix ? `${name.first} ${name.suffix}, ${member.name}` : member.name;
      return <button key={member.id} ref={pressed ? selected : undefined} type="button" className="favorite-person" aria-pressed={pressed} title={member.name} aria-label={`${label}, ${count} ${count === 1 ? "favorito" : "favoritos"}`} onClick={() => onChange({ mine: "", person: pressed ? "" : member.id })}>
        <span className="favorite-person-avatar" data-tone={favoriteAvatarTone(member.id)}><Avatar name={member.name} /></span>
        <span className="favorite-person-name"><span>{name.first}</span>{name.suffix && <> <span>{name.suffix}</span></>}</span>
        <small>{count}</small>
      </button>;
    })}
  </div>;
}
