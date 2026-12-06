"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Surface, SurfaceFooter } from "@/components/ui/surface";
import { useWorkspace } from "@/components/workspace-provider";
import { formatBrlMinor, formatCnyMinor, parseFinancialMinor } from "@/lib/domain/financial-money";
import { costRequest } from "./package-cost-client";
import "./financial-forms.css";

export const moneyValue = (value: string, currency: "CNY" | "BRL") => {
  const amount = parseFinancialMinor(value, currency);
  if (amount === null) throw new Error(`Informe o valor em ${currency}, inclusive zero quando aplicável.`);
  return amount;
};
export const localOccurrence = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export const inputMoney = (value: number) => `${Math.floor(value / 100)},${String(value % 100).padStart(2, "0")}`;
export const signedMoney = (value: number, currency: "BRL" | "CNY") => `${value < 0 ? "−" : ""}${currency === "BRL" ? formatBrlMinor(Math.abs(value)) : formatCnyMinor(Math.abs(value))}`;
export function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label>{label}<input inputMode="decimal" pattern={String.raw`\s*[0-9]+([,.][0-9]{1,2})?\s*`} title="Informe até duas casas decimais." value={value} onChange={event => onChange(event.target.value)} placeholder="0,00" required /></label>;
}
type Review = { balances?: {claimId:string;before:number;after:number}[]; content?:{labels?:Record<string,string>}; people?:{personId:string;equivalentMicrounits:number;obligationNativeMinor:number;ownFundingNativeMinor:number;feeDueBrlCents:number;feeFundedBrlCents:number}[]; cnyMinor?: number; nativeMinor?: number; nativeCurrency?: "CNY" | "BRL"; principalBrlCents?: number; feeBrlCents?: number; totalBrlCents?: number; historicalCostBrlCents?: number; balanceBeforeCnyMinor?: number; balanceAfterCnyMinor?: number; amountBrlCents?: number; allocatedBrlCents?: number; excessBrlCents?: number; restoredCnyMinor?: number; reopenedBrlCents?: number; claims?: { debtorId: string; creditorId: string; currency: "BRL" | "CNY"; amountMinor: number }[]; sources?: {id:string;personId:string;kind:string;nativeMinor:number}[]; crosses?: { costItemId?: string; unitIndex?: number; sourceId?: string; funderId: string; beneficiaryId: string; amountMinor: number; component: string }[]; fees?: { topupId: string; amountBrlCents: number; remainingBrlCents: number }[]; provisional?: boolean; allocations?: {component:string;allocations:{sourceId?:string;costItemId:string;unitIndex:number;personId:string;amountMinor:number}[]}[] };
export function FinancialReview({ value, members }: { value: Review; members: { id: string; name: string }[] }) {
  const person = (id: string) => members.find(row => row.id === id)?.name ?? "Participante";
  const sourceOwners = new Map(value.sources?.map(source => [source.id, person(source.personId)]));
  const facts: [string, string][] = [];
  if (value.cnyMinor !== undefined) facts.push(["CNY recebidos", formatCnyMinor(value.cnyMinor)]);
  if (value.nativeMinor !== undefined) facts.push(["Pagamento à HubBuy", value.nativeCurrency === "BRL" ? formatBrlMinor(value.nativeMinor) : formatCnyMinor(value.nativeMinor)]);
  if (value.principalBrlCents !== undefined) facts.push(["Principal / base histórica BRL", formatBrlMinor(value.principalBrlCents)]);
  if (value.feeBrlCents !== undefined) facts.push(["Taxa atribuída", formatBrlMinor(value.feeBrlCents)]);
  if (value.totalBrlCents !== undefined) facts.push(["Total do comprovante", formatBrlMinor(value.totalBrlCents)]);
  if (value.nativeCurrency === "CNY" && value.sources) facts.push(["Saldo HubBuy usado", formatCnyMinor(value.sources.filter(source => source.kind === "balance").reduce((sum, source) => sum + source.nativeMinor, 0))]);
  if (value.historicalCostBrlCents !== undefined) facts.push(["Custo histórico do frete", formatBrlMinor(value.historicalCostBrlCents)]);
  if (value.balanceBeforeCnyMinor !== undefined) facts.push(["Saldo antes", formatCnyMinor(value.balanceBeforeCnyMinor)]);
  if (value.balanceAfterCnyMinor !== undefined) facts.push([value.nativeMinor !== undefined ? "Sobra na carteira" : "Saldo depois", formatCnyMinor(value.balanceAfterCnyMinor)]);
  if (value.amountBrlCents !== undefined) facts.push(["Transferência registrada", formatBrlMinor(value.amountBrlCents)]);
  if (value.allocatedBrlCents !== undefined) facts.push(["Baixa em obrigações", formatBrlMinor(value.allocatedBrlCents)]);
  if (value.excessBrlCents !== undefined) facts.push(["Crédito a devolver", formatBrlMinor(value.excessBrlCents)]);
  if (value.restoredCnyMinor !== undefined) facts.push(["Saldo restaurado por anulação", formatCnyMinor(value.restoredCnyMinor)]);
  if (value.reopenedBrlCents !== undefined) facts.push(["Valor reaberto", formatBrlMinor(value.reopenedBrlCents)]);
  const funding = new Map<string, NonNullable<Review["crosses"]>>();
  for (const row of value.crosses ?? []) {
    const key = JSON.stringify([row.funderId, row.beneficiaryId, row.component]);
    const group = funding.get(key) ?? [];
    group.push(row);
    funding.set(key, group);
  }
  return <div className="financial-review" aria-live="polite"><h3>Confira antes de confirmar</h3>
    {value.claims && <section><h4>Quem paga a quem</h4>{value.claims.length ? <ul>{value.claims.map((row, index) => <li key={index}>{person(row.debtorId)} paga {row.currency === "CNY" ? formatCnyMinor(row.amountMinor) : formatBrlMinor(row.amountMinor)} a {person(row.creditorId)}</li>)}</ul> : <p>Nenhuma obrigação em aberto nesta versão.</p>}</section>}
    {value.balances?.map(row => <p key={row.claimId}>Em aberto: <strong>{formatBrlMinor(row.before)} → {formatBrlMinor(row.after)}</strong></p>)}
    {value.provisional && <p className="muted">Conteúdo aberto: o pagamento será preservado, mas o rateio deverá ser conferido após o fechamento.</p>}
    <dl>{facts.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{amount}</dd></div>)}</dl>
    {value.fees?.length ? <section><h4>Taxas das recargas</h4>{value.fees.map(row => <p key={row.topupId}>Atribuir {formatBrlMinor(row.amountBrlCents)} · restante {formatBrlMinor(row.remainingBrlCents)}</p>)}</section> : null}
    {funding.size > 0 && <details><summary>Financiamentos entre participantes</summary><ul>{Array.from(funding, ([key, rows]) => {
      const first = rows[0];
      const currency = first.component === "native" && value.nativeCurrency !== "BRL" ? "CNY" : "BRL";
      return <li key={key}><details><summary>{person(first.funderId)} → {person(first.beneficiaryId)} · {first.component === "fee" ? "Taxa" : "Principal"} · {signedMoney(rows.reduce((sum, row) => sum + row.amountMinor, 0), currency)}</summary><ul>{rows.map((row, index) => <li key={index}>{row.costItemId&&`${value.content?.labels?.[row.costItemId]??"Produto"} · unidade ${(row.unitIndex??0)+1} · `}{signedMoney(row.amountMinor, currency)}</li>)}</ul></details></li>;
    })}</ul></details>}
    {value.people&&<details><summary>Posição de cada participante</summary>{value.people.map(row=><section key={row.personId}><h4>{person(row.personId)}</h4><p>Equivalência financeira: {(row.equivalentMicrounits/1000000).toLocaleString("pt-BR",{maximumFractionDigits:3})} unidades.</p><dl><div><dt>Obrigação do frete</dt><dd>{value.nativeCurrency==="BRL"?formatBrlMinor(row.obligationNativeMinor):formatCnyMinor(row.obligationNativeMinor)}</dd></div><div><dt>Financiamento próprio</dt><dd>{value.nativeCurrency==="BRL"?formatBrlMinor(row.ownFundingNativeMinor):formatCnyMinor(row.ownFundingNativeMinor)}</dd></div><div><dt>Posição principal</dt><dd>{signedMoney(row.obligationNativeMinor-row.ownFundingNativeMinor,value.nativeCurrency??"CNY")}</dd></div><div><dt>Taxa devida / financiada</dt><dd>{formatBrlMinor(row.feeDueBrlCents)} / {formatBrlMinor(row.feeFundedBrlCents)}</dd></div></dl></section>)}</details>}
    {value.allocations && <details><summary>Cálculo por unidade e participante</summary><p className="muted">Cada unidade física conta uma vez. A parcela compartilhada segue os pesos preservados do produto.</p>{value.allocations.map(group=><section key={group.component}><h4>{group.component==="native"?"Obrigação nativa":group.component==="fee"?"Taxa BRL":"Base histórica BRL"}</h4><ul>{group.allocations.map((row,index)=><li key={index}>{value.content?.labels?.[row.costItemId]??"Produto"} · unidade {row.unitIndex+1} · {person(row.personId)} · {row.sourceId && sourceOwners.has(row.sourceId) && `fonte ${sourceOwners.get(row.sourceId)} · `}{group.component==="native" && value.nativeCurrency!=="BRL"?formatCnyMinor(row.amountMinor):formatBrlMinor(row.amountMinor)}</li>)}</ul></section>)}</details>}
  </div>;
}
export function FinancialReviewSurface({ title, description, url, previewOperation, confirmOperation, makeCommand, children, onClose, onRefresh, onConfirmed, identity, revisionKey, approval, confirmLabel = "Confirmar registro", compact = false }: {
  title: string; description: string; url: string; previewOperation: string; confirmOperation: string; makeCommand: () => Record<string, unknown>;
  children: React.ReactNode; onClose: () => void; onRefresh: () => Promise<void>; onConfirmed?: () => void; identity: string; revisionKey?: string; approval?: (review: Review, command: Record<string, unknown>) => {label: string; apply: (command: Record<string, unknown>) => Record<string, unknown>} | undefined; confirmLabel?: string;
  compact?: boolean;
}) {
  const { data, registerWorkspaceDraft } = useWorkspace();
  const formId = useId();
  const key = `loti.finance:${data.currentUser.id}:${data.workspaceId}:${identity}:${confirmOperation}`;
  const [pending, setPending] = useState<Record<string, unknown> | null>(() => { try { return JSON.parse(sessionStorage.getItem(key) ?? "null"); } catch { return null; } });
  const [reviewKey, setReviewKey] = useState<string>();
  const [prepared, setPrepared] = useState<Record<string, unknown> | null>(null), [review, setReview] = useState<Review | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [confirmed, setConfirmed] = useState(false);
  useEffect(() => registerWorkspaceDraft(`finance:${identity}`, true), [registerWorkspaceDraft, identity]);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  useEffect(() => { if (review) reviewRef.current?.focus(); }, [review]);
  const invalidate = () => { setPrepared(null); setReview(null); setConfirmed(false); };
  const clearPending = () => { try { sessionStorage.removeItem(key); } catch { /* A stale saved command remains safe to replay. */ } setPending(null); };
  async function preview(event: React.FormEvent) {
    event.preventDefault(); if (busy || pending) return;
    try {
      setError(""); setBusy(true);
      const command = { ...makeCommand(), idempotencyKey: crypto.randomUUID() };
      const response = await costRequest<Review>(url, { operation: previewOperation, command }, data.workspaceId);
      if (!response.ok || !response.data) { invalidate(); setError(response.error ?? "Não foi possível conferir."); if (response.status === 409) await onRefresh(); return; }
      setReviewKey(revisionKey); setPrepared(command); setReview(response.data); setConfirmed(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Confira os campos."); }
    finally { setBusy(false); }
  }
  async function confirm(command: Record<string, unknown>) {
    if (busy) return;
    try { sessionStorage.setItem(key, JSON.stringify(command)); } catch { setError("Libere o armazenamento da sessão para guardar a tentativa e recuperar uma resposta perdida."); return; }
    setPending(command); setBusy(true); setError("");
    const response = await costRequest(url, { operation: confirmOperation, command }, data.workspaceId);
    if (!response.ok) {
      setBusy(false);
      if (response.status >= 400 && response.status < 500) { clearPending(); invalidate(); await onRefresh(); setError(response.error ?? "Confira uma nova prévia."); }
      else setError("A resposta ficou incerta. Confira a mesma tentativa abaixo antes de iniciar outra.");
      return;
    }
    clearPending();
    try { await onRefresh(); }
    finally {
      onConfirmed?.();
      setBusy(false);
      onClose();
    }
  }
  const visibleReview = reviewKey === revisionKey ? review : null;
  const consent = visibleReview && prepared ? approval?.(visibleReview, prepared) : undefined;
  const actions = <div className="form-actions">
    <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
    {prepared && visibleReview
      ? <Button type="button" disabled={busy || !confirmed} onClick={() => void confirm(consent ? consent.apply(prepared) : prepared)}>{busy ? "Registrando…" : confirmLabel}</Button>
      : <Button type="submit" form={formId} disabled={busy}>{busy ? "Conferindo…" : "Conferir prévia"}</Button>}
  </div>;
  return <Surface sheet={!compact} fixedFooter={compact} open title={title} description={description} mobileFocusHeading={compact} onOpenChange={open => { if (!open && !busy) onClose(); }} className={compact ? "financial-sheet financial-receipt-dialog" : "financial-sheet"}>
    {pending ? <section className="financial-form"><h3>Tentativa pendente</h3><p>O registro pode ter sido confirmado. Recuperar esta tentativa usa os mesmos dados e evita duplicação.</p>{error && <p ref={errorRef} tabIndex={-1} role="alert" className="error">{error}</p>}<Button disabled={busy} onClick={() => void confirm(pending)}>{busy ? "Conferindo…" : "Conferir tentativa pendente"}</Button></section> : <form id={formId} className="financial-form" onSubmit={event => void preview(event)}>
      <fieldset disabled={busy} onChange={invalidate} onClick={event=>{if((event.target as HTMLElement).closest("button"))invalidate();}}>{children}</fieldset>
      {error && <p ref={errorRef} tabIndex={-1} role="alert" className="error">{error}</p>}
      {visibleReview && <><div ref={reviewRef} tabIndex={-1}><FinancialReview value={visibleReview} members={data.members} /></div><label className="financial-check"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />{consent?.label ?? "Conferi os valores, participantes e efeitos deste registro."}</label></>}
      {compact ? <SurfaceFooter>{actions}</SurfaceFooter> : actions}
    </form>}
  </Surface>;
}
