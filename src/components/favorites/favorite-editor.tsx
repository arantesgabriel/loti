"use client";
import { useForm, useWatch } from "react-hook-form";
import { useEffect, useId } from "react";
import { AlertTriangle } from "lucide-react";
import type { ClientData } from "@/lib/domain/services";
import { parseMoney, moneyInput } from "@/lib/domain/money";
import { buildCanonicalProductKey, detectPlatform, platformLabels } from "@/lib/domain/urls";
import { Surface } from "../ui/surface";
import { Button } from "../ui/button";
import { useWorkspace } from "../workspace-provider";
import { useDraftClose } from "./use-draft-close";
import "./favorites.css";

export type ClientFavorite = ClientData["favorites"][number];
type Fields = { name: string; url: string; price: string; variant: string; notes: string; collectionId: string; qcStatus: "not_reviewed" | "approved" | "rejected" };
export function FavoriteEditor({ favorite, initialCollectionId = "", onClose, onExisting, returnFocusTo }: {
  favorite?: ClientFavorite; initialCollectionId?: string; onClose: () => void; onExisting: (favorite: ClientFavorite) => void; returnFocusTo?: { readonly current: HTMLElement | null };
}) {
  const { data, busy, mutate, registerWorkspaceDraft } = useWorkspace();
  const id = useId();
  const { register, handleSubmit, control, setError, setFocus, clearErrors, formState: { errors, isDirty } } = useForm<Fields>({ defaultValues: {
    name: favorite?.name ?? "", url: favorite?.url ?? "", price: moneyInput(favorite?.priceCents ?? null), variant: favorite?.variant ?? "", notes: favorite?.notes ?? "",
    collectionId: favorite?.collectionId ?? initialCollectionId, qcStatus: favorite?.qcStatus ?? "not_reviewed",
  } });
  useEffect(() => registerWorkspaceDraft("favorite-editor", isDirty), [isDirty, registerWorkspaceDraft]);
  const { requestClose, confirmation } = useDraftClose(isDirty, busy, onClose);
  const url = useWatch({ control, name: "url" }), key = buildCanonicalProductKey(url);
  const duplicate = key ? data.favorites.find(f => f.canonicalProductKey === key && f.id !== favorite?.id) : undefined;
  async function save(fields: Fields) {
    clearErrors("price");
    let priceCents;
    try { priceCents = parseMoney(fields.price); }
    catch (error) { setError("price", { type: "validate", message: (error as Error).message }); setFocus("price"); return; }
    if (await mutate("favorite.save", { ...fields, priceCents, collectionId: fields.collectionId || null }, favorite?.id, "Favorito salvo")) onClose();
  }
  const field = (name: string) => id + "-" + name;
  return <><Surface sheet mobileFocusHeading className="favorite-editor" returnFocusTo={returnFocusTo} title={favorite ? "Editar favorito" : "Novo favorito"} description="Guarde o link. Os detalhes podem ficar para depois." open onOpenChange={open => { if (!open) requestClose(); }}>
    <form onSubmit={handleSubmit(save)} aria-busy={busy} noValidate>
      <div className="favorite-field"><label htmlFor={field("url")}>Link do produto</label><input id={field("url")} type="url" autoComplete="off" spellCheck={false} placeholder="https://…" required aria-invalid={!!errors.url} aria-describedby={field("platform") + (errors.url ? " " + field("url-error") : "")} {...register("url", { required: "Informe o link.", validate: value => { try { const parsed = new URL(value); return (["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password) || "Use um link http ou https válido."; } catch { return "Use um link http ou https válido."; } } })} /><small className="muted" id={field("platform")}>{url ? platformLabels[detectPlatform(url)] : "Cole o link original do produto."}</small>{errors.url && <span className="field-error" id={field("url-error")} role="alert">{errors.url.message}</span>}</div>
      <div className="favorite-field"><label htmlFor={field("name")}>Nome do produto</label><input id={field("name")} placeholder="Ex.: Nike Vomero 18" autoComplete="off" maxLength={200} required aria-invalid={!!errors.name} aria-describedby={errors.name ? field("name-error") : undefined} {...register("name", { required: "Informe um nome.", validate: value => !!value.trim() || "Informe um nome." })} />{errors.name && <span className="field-error" id={field("name-error")} role="alert">{errors.name.message}</span>}</div>
      <div className="favorite-field"><label htmlFor={field("price")}>Preço de referência (R$)</label><input id={field("price")} inputMode="decimal" autoComplete="off" placeholder="Opcional" aria-invalid={!!errors.price} aria-describedby={field("price-help") + (errors.price ? " " + field("price-error") : "")} {...register("price")} /><small className="muted" id={field("price-help")}>Pode ser ajustado quando entrar na compra.</small>{errors.price && <span className="field-error" id={field("price-error")} role="alert">{errors.price.message}</span>}</div>
      {duplicate && <div className="duplicate-warning" role="status"><AlertTriangle size={18} aria-hidden="true" /><div><strong>Este link já está nos favoritos</strong><p>{duplicate.name} · {data.members.find(m => m.id === duplicate.ownerId)?.name}</p><Button type="button" variant="ghost" size="sm" onClick={() => requestClose(() => onExisting(duplicate))}>Ver existente</Button></div></div>}
      <div className="favorite-field"><label htmlFor={field("variant")}>Variação / modelo</label><input id={field("variant")} placeholder="Cor, tamanho, modelo…" autoComplete="off" maxLength={500} {...register("variant")} /></div>
      <div className="favorite-field"><label htmlFor={field("collection")}>Coleção</label><select id={field("collection")} {...register("collectionId")}><option value="">Sem coleção</option>{data.collections.filter(c => c.ownerId === data.currentUser.id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <details open={!!favorite}><summary>Mais detalhes</summary><div className="details-fields">
        <div className="favorite-field"><label htmlFor={field("qc")}>Avaliação QC</label><select id={field("qc")} {...register("qcStatus")}><option value="not_reviewed">Não avaliado</option><option value="approved">Aprovado</option><option value="rejected">Reprovado</option></select></div>
        <div className="favorite-field"><label htmlFor={field("notes")}>Notas</label><textarea id={field("notes")} placeholder="O que você quer lembrar deste produto?" maxLength={4000} {...register("notes")} /></div>
      </div></details>
      <div className="form-actions"><Button type="button" variant="outline" disabled={busy} onClick={() => requestClose()}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? "Salvando…" : duplicate ? "Salvar mesmo assim" : "Salvar favorito"}</Button></div>
    </form>
  </Surface>{confirmation}</>;
}
