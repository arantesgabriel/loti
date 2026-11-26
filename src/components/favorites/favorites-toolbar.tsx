"use client";
import { useId } from "react";
import { LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "../ui/button";
import { useWorkspace } from "../workspace-provider";
import { platforms, platformLabels } from "@/lib/domain/urls";
import { qcLabels } from "./favorite-detail";

export type FavoriteFilters = { q: string; mine: string; person: string; platform: string; qc: string; price: string; collection: string };
export function FavoritesToolbar({ values, open, onToggle, onChange, onNewCollection }: {
  values: FavoriteFilters; open: boolean; onToggle: () => void; onChange: (patch: Partial<FavoriteFilters>) => void; onNewCollection: () => void;
}) {
  const { data, busy, mutate } = useWorkspace();
  const id = useId();
  const count = [values.person, values.mine, values.platform, values.qc, values.price, values.collection].filter(Boolean).length;
  const collections = <><option value="">Todas as coleções</option><option value="none">Sem coleção</option>{data.members.map(member => <optgroup key={member.id} label={member.id === data.currentUser.id ? "Minhas coleções" : `De ${member.name}`}>{data.collections.filter(c => c.ownerId === member.id).map(c => <option key={c.id} value={c.id}>{c.name}{member.id !== data.currentUser.id ? ` · ${member.name}` : ""}</option>)}</optgroup>)}</>;
  return <div className="favorites-tools">
    <div className="favorites-toolbar"><div className="search-input"><Search size={18} aria-hidden="true" /><input aria-label="Buscar favoritos" placeholder="Buscar favoritos…" maxLength={4000} value={values.q} onChange={event => onChange({ q: event.target.value })} />{values.q && <Button size="icon" variant="ghost" aria-label="Limpar busca" onClick={() => onChange({ q: "" })}><X size={16} aria-hidden="true" /></Button>}</div>
      <Button variant={open || count ? "soft" : "outline"} className="favorites-filter-toggle" aria-label="Filtros" aria-controls={`${id}-panel`} aria-expanded={open} onClick={onToggle}><SlidersHorizontal size={18} aria-hidden="true" /><span>Filtros</span>{count > 0 && <span className="favorites-filter-count">{count}</span>}</Button>
      <div className="view-toggle" role="group" aria-label="Visualização">{([['list', 'Lista', List], ['cards', 'Cards', LayoutGrid]] as const).map(([view, label, Icon]) => <Button key={view} aria-label={label} title={label} aria-pressed={data.view === view} variant="ghost" size="icon" disabled={busy} onClick={() => { if (data.view !== view) void mutate("preference.view", view, undefined, null); }}><Icon size={18} aria-hidden="true" /></Button>)}</div>
    </div>
    <div className="mobile-collections"><div className="favorite-field"><label htmlFor={`${id}-mobile-collection`}>Coleção</label><select id={`${id}-mobile-collection`} aria-label="Filtrar por coleção" value={values.collection} onChange={event => onChange({ collection: event.target.value })}>{collections}</select></div><Button variant="outline" size="icon" aria-label="Nova coleção" title="Nova coleção" onClick={onNewCollection}><Plus size={18} aria-hidden="true" /></Button></div>
    {open && <div className="favorites-filter-panel" id={`${id}-panel`}>
      <div className="favorite-field"><label htmlFor={`${id}-person`}>Pessoa</label><select id={`${id}-person`} value={values.mine ? data.currentUser.id : values.person} onChange={event => onChange(event.target.value === data.currentUser.id ? { person: "", mine: "1" } : { person: event.target.value, mine: "" })}><option value="">Todas as pessoas</option>{data.members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select></div>
      <div className="favorite-field"><label htmlFor={`${id}-platform`}>Plataforma</label><select id={`${id}-platform`} value={values.platform} onChange={event => onChange({ platform: event.target.value })}><option value="">Todas as plataformas</option>{platforms.map(platform => <option key={platform} value={platform}>{platformLabels[platform]}</option>)}</select></div>
      <div className="favorite-field favorites-desktop-collection"><label htmlFor={`${id}-collection`}>Coleção</label><select id={`${id}-collection`} value={values.collection} onChange={event => onChange({ collection: event.target.value })}>{collections}</select></div>
      <div className="favorite-field"><label htmlFor={`${id}-qc`}>QC</label><select id={`${id}-qc`} value={values.qc} onChange={event => onChange({ qc: event.target.value })}><option value="">Todas as avaliações</option>{Object.entries(qcLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
      <div className="favorite-field"><label htmlFor={`${id}-price`}>Preço</label><select id={`${id}-price`} value={values.price} onChange={event => onChange({ price: event.target.value })}><option value="">Todos</option><option value="yes">Com preço</option><option value="no">Sem preço</option></select></div>
    </div>}
  </div>;
}

export function ActiveFilterSummary({ values, onChange }: { values: FavoriteFilters; onChange: (patch: Partial<FavoriteFilters>) => void }) {
  const { data } = useWorkspace();
  const entries: { label: string; clear: Partial<FavoriteFilters> }[] = [];
  if (values.q) entries.push({ label: `Busca: ${values.q}`, clear: { q: "" } });
  if (values.mine || values.person) entries.push({ label: values.mine ? "Meus favoritos" : `De ${data.members.find(member => member.id === values.person)?.name ?? "Pessoa"}`, clear: { mine: "", person: "" } });
  if (values.collection) entries.push({ label: values.collection === "none" ? "Sem coleção" : `Coleção: ${data.collections.find(collection => collection.id === values.collection)?.name ?? "Coleção"}`, clear: { collection: "" } });
  if (values.platform) entries.push({ label: platformLabels[values.platform as keyof typeof platformLabels], clear: { platform: "" } });
  if (values.qc) entries.push({ label: `QC: ${qcLabels[values.qc as keyof typeof qcLabels]}`, clear: { qc: "" } });
  if (values.price) entries.push({ label: values.price === "yes" ? "Com preço" : "Sem preço", clear: { price: "" } });
  if (!entries.length) return null;
  function focusSearch() { document.querySelector<HTMLInputElement>('.favorites-screen input[aria-label="Buscar favoritos"]')?.focus(); }
  return <div className="favorites-active-filters" role="group" aria-label="Critérios aplicados">{entries.map(entry => <button key={entry.label} className="favorite-filter-chip" title={entry.label} aria-label={`Remover filtro ${entry.label}`} onClick={event => {
    const siblings = Array.from(event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>(".favorite-filter-chip"));
    const index = siblings.indexOf(event.currentTarget), next = siblings[index + 1] ?? siblings[index - 1];
    onChange(entry.clear);
    if (next) next.focus(); else focusSearch();
  }}><span>{entry.label}</span><X size={14} aria-hidden="true" /></button>)}{[values.mine, values.person, values.platform, values.qc, values.price, values.collection].some(Boolean) && <Button variant="ghost" size="sm" onClick={() => { onChange({ mine: "", person: "", platform: "", qc: "", price: "", collection: "" }); focusSearch(); }}>Limpar filtros</Button>}</div>;
}
