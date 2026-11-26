"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PanelRightOpen, Wallet } from "lucide-react";
import { Avatar } from "@/components/shared";
import { favoriteAvatarTone } from "@/components/favorites/favorite-people";
import { LoadingStatus, PendingLabel, Skeleton } from "@/components/ui/loading";
import { Surface, SurfaceFooter } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/workspace-provider";
import { calculateExternalFeeBrl, formatBrlMinor, formatCnyMinor } from "@/lib/domain/financial-money";
import { principalFromTopupTotal } from "@/lib/domain/hubbuy-topup-calculations";
import type { hubbuyTopupServices } from "@/lib/domain/hubbuy-topup-services";
import { costRequest, percentFromBasisPoints } from "./package-cost-client";
import { FinancialReviewSurface, inputMoney, localOccurrence, MoneyField, moneyValue } from "./financial-review-surface";
type History=Awaited<ReturnType<ReturnType<typeof hubbuyTopupServices>["list"]>>;
type Account={id:string;label:string;revision:number};
export function TopupForm({account,reversal,onClose,onRefresh}:{account:Account;reversal?:History["items"][number];onClose:()=>void;onRefresh:()=>Promise<void>}){
  const {data}=useWorkspace();
  const [mode,setMode]=useState<"principal_and_fee"|"total_with_fee">("total_with_fee"),[feeMode,setFeeMode]=useState<"percentage"|"effective">("percentage"),[method,setMethod]=useState<"pix"|"card">("pix");
  const [cny,setCny]=useState(""),[principal,setPrincipal]=useState(""),[fee,setFee]=useState("0,00"),[total,setTotal]=useState(""),[bps,setBps]=useState("1,00"),[feeReason,setFeeReason]=useState(""),[reason,setReason]=useState(""),[date,setDate]=useState(localOccurrence),[reference,setReference]=useState(""),[noReference,setNoReference]=useState(false);
  const [paidAll,setPaidAll]=useState(true);
  const [funders,setFunders]=useState<Record<string,{cny:string;principal:string;fee:string}>>({[data.currentUser.id]:{cny:"",principal:"",fee:""}});
  const [fillError,setFillError]=useState("");
  const receipt=()=>mode==="total_with_fee"?principalFromTopupTotal(moneyValue(total,"BRL"),moneyValue(bps,"BRL")):{principalBrlCents:moneyValue(principal,"BRL"),feeBrlCents:moneyValue(fee,"BRL")};
  const makeCommand=()=>{
    const common={expectedRevision:account.revision,occurredAt:new Date(date).toISOString(),reason};
    if(reversal)return {...common,topupId:reversal.id,confirmedRegistrationError:true};
    const wholeReceipt = paidAll ? receipt() : null;
    return {...common,cnyMinor:moneyValue(cny,"CNY"),method,receipt:mode==="total_with_fee"?{mode,totalBrlCents:moneyValue(total,"BRL")}:{mode,principalBrlCents:moneyValue(principal,"BRL"),feeBrlCents:moneyValue(fee,"BRL")},fee:feeMode==="percentage"?{mode:feeMode,bps:moneyValue(bps,"BRL")}:{mode:feeMode,reason:feeReason},funders:wholeReceipt?[{personId:data.currentUser.id,cnyMinor:moneyValue(cny,"CNY"),principalBrlCents:wholeReceipt.principalBrlCents,feeBrlCents:wholeReceipt.feeBrlCents}]:Object.entries(funders).map(([personId,row])=>({personId,cnyMinor:moneyValue(row.cny,"CNY"),principalBrlCents:moneyValue(row.principal,"BRL"),feeBrlCents:moneyValue(row.fee,"BRL")})),externalReference:reference.trim()||null,confirmedNoReference:noReference,confirmedReceived:true};
  };
  return <FinancialReviewSurface title={reversal?"Anular registro de recarga":"Registrar recarga"} description={reversal?"Compensa um erro de registro e preserva o histórico. Não afirma uma devolução bancária ou retirada real.":`Conta ${account.label}. Informe o valor creditado e os dados do comprovante.`} url={`/api/hubbuy/accounts/${account.id}/topups`} previewOperation={reversal?"reversal.preview":"preview"} confirmOperation={reversal?"reverse":"record"} identity={account.id+(reversal?.id??"")} revisionKey={String(account.revision)} makeCommand={makeCommand} onClose={onClose} onRefresh={onRefresh}>
    {!reversal&&<><div className="financial-fields"><MoneyField label="CNY recebidos" value={cny} onChange={setCny}/><label>Método<select value={method} onChange={event=>setMethod(event.target.value as typeof method)}><option value="pix">PIX</option><option value="card">Cartão</option></select></label></div>
      <label>Valores do comprovante<select value={mode} onChange={event=>{setMode(event.target.value as typeof mode);if(event.target.value==="total_with_fee")setFeeMode("percentage");}}><option value="principal_and_fee">Principal + taxa</option><option value="total_with_fee">Total com taxa percentual</option></select></label>
      {mode==="total_with_fee"?<MoneyField label="Total pago em BRL" value={total} onChange={setTotal}/>:<div className="financial-fields"><MoneyField label="Principal em BRL" value={principal} onChange={setPrincipal}/><MoneyField label="Taxa em BRL" value={fee} onChange={setFee}/></div>}
      <label>Taxa capturada<select value={feeMode} onChange={event=>setFeeMode(event.target.value as typeof feeMode)} disabled={mode==="total_with_fee"}><option value="percentage">Percentual</option><option value="effective">Valor efetivo do comprovante</option></select></label>
      {feeMode==="percentage"?<><MoneyField label="Taxa (%)" value={bps} onChange={setBps}/>{mode==="principal_and_fee"&&<Button type="button" variant="outline" onClick={()=>{try{setFee(inputMoney(calculateExternalFeeBrl(moneyValue(principal,"BRL"),moneyValue(bps,"BRL"))));setFillError("");}catch(error){setFillError((error as Error).message);}}}>Calcular taxa percentual</Button>}</>:<label>Motivo da taxa efetiva<textarea required value={feeReason} onChange={event=>setFeeReason(event.target.value)}/></label>}
      <section><h3>Quem pagou</h3><label>Divisão do comprovante<select value={paidAll?"self":"split"} onChange={event=>setPaidAll(event.target.value==="self")}><option value="self">Paguei tudo</option><option value="split">Informar quem pagou e dividir valores</option></select></label>{!paidAll&&<><p className="muted">Informe as parcelas explícitas de CNY, principal BRL e taxa BRL. A taxa pode ter outro financiador.</p>{data.members.map(member=><div key={member.id} className="financial-person"><label className="financial-check"><input type="checkbox" checked={!!funders[member.id]} onChange={event=>setFunders(current=>{const next={...current};if(event.target.checked)next[member.id]={cny:"0,00",principal:"0,00",fee:"0,00"};else delete next[member.id];return next;})}/>{member.name}</label>{funders[member.id]&&<div className="financial-fields">{(["cny","principal","fee"] as const).map(key=><MoneyField key={key} label={`${key==="cny"?"CNY":key==="principal"?"Principal BRL":"Taxa BRL"} · ${member.name}`} value={funders[member.id][key]} onChange={value=>setFunders(current=>({...current,[member.id]:{...current[member.id],[key]:value}}))}/>)}</div>}</div>)}</>}</section>
      {fillError&&<p role="alert" className="error">{fillError}</p>}
      <label>Referência externa<input value={reference} onChange={event=>setReference(event.target.value)} maxLength={200}/></label>{!reference.trim()&&<label className="financial-check"><input type="checkbox" checked={noReference} onChange={event=>setNoReference(event.target.checked)}/>Conferi o extrato e o comprovante; este registro não tem referência externa.</label>}
    </>}
    <label>Ocorrência<input type="datetime-local" required value={date} onChange={event=>setDate(event.target.value)}/></label><label>Motivo / descrição<textarea required minLength={3} maxLength={1000} value={reason} onChange={event=>setReason(event.target.value)}/></label>
  </FinancialReviewSurface>;
}
type Topup = History["items"][number];

function Money({ value, currency }: { value: number | null | undefined; currency: "CNY" | "BRL" }) {
  const format = currency === "CNY" ? formatCnyMinor : formatBrlMinor;
  return value == null ? "Não informado" : format(value);
}

function TopupAmount({ value }: { value: number }) {
  const output = useRef<HTMLSpanElement>(null);
  const displayed = useRef(value);
  const formatted = formatCnyMinor(value);

  useEffect(() => {
    const node = output.current;
    if (!node) return;
    const from = displayed.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const settle = () => {
      cancelAnimationFrame(frame);
      displayed.current = value;
      node.textContent = formatted;
    };
    if (from === value || preference.matches) {
      settle();
      return;
    }
    const start = performance.now();
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / 420);
      displayed.current = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
      node!.textContent = formatCnyMinor(displayed.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    node.textContent = formatCnyMinor(from);
    frame = requestAnimationFrame(tick);
    preference.addEventListener("change", settle);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", settle);
    };
  }, [value, formatted]);

  return <strong className="topup-amount"><span className="sr-only">{formatted}</span><span aria-hidden="true" ref={output}>{formatted}</span></strong>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

function FunderAvatar({ id, name }: { id: string; name: string }) {
  return <span className="topup-avatar" data-tone={favoriteAvatarTone(id)} aria-hidden="true"><Avatar name={name} /></span>;
}

function TopupCard({ row, index, nameOf, onDetails, onReverse, revalidating }: {
  row: Topup;
  index: number;
  nameOf: (id: string) => string;
  onDetails: (trigger: HTMLButtonElement) => void;
  onReverse?: () => void;
  revalidating: boolean;
}) {
  const people = [...new Set(row.funders.map(person => person.personId))];
  const personId = people[0];
  const date = row.occurredAt ? new Date(row.occurredAt).toLocaleDateString("pt-BR") : "Data não informada";
  return <li id={`recarga-${row.id}`} className="topup-card" data-reveal={index < 3 ? index : undefined}>
    <div className="topup-card-heading">
      <span className="topup-icon"><Wallet size={19} aria-hidden="true" /></span>
      <div><h3>{row.reversed ? "Recarga anulada" : "Recarga de saldo"}</h3><p>{date}</p></div>
      <TopupAmount value={row.cnyMinor} />
    </div>
    {row.reason && <p className="topup-description">{row.reason}</p>}
    <dl className="topup-metrics">
      <Fact label="Principal"><Money value={row.principalBrlCents} currency="BRL" /></Fact>
      <Fact label="Taxa"><Money value={row.feeBrlCents} currency="BRL" /></Fact>
      <Fact label="Saldo disponível do lote"><Money value={row.availableCnyMinor} currency="CNY" /></Fact>
      <Fact label={people.length === 1 ? "Financiador" : "Financiadores"}>
        {people.length === 1 ? <span className="topup-person"><FunderAvatar id={personId} name={nameOf(personId)} /><span className="topup-person-name" title={nameOf(personId)}>{nameOf(personId)}</span></span> :
          people.length > 1 ? <span className="topup-person topup-people-group">
            <span className="topup-avatar-stack" aria-hidden="true">{people.slice(0, 3).map(id => <FunderAvatar key={id} id={id} name={nameOf(id)} />)}{people.length > 3 && <span className="topup-avatar-overflow">+{people.length - 3}</span>}</span>
            <span>{people.length} pessoas</span>
          </span> : "Não informados"}
      </Fact>
    </dl>
    <div className="topup-card-actions">
      {row.pendingFeeBrlCents > 0 && <p className="topup-pending">Taxa pendente <strong><Money value={row.pendingFeeBrlCents} currency="BRL" /></strong></p>}
      {onReverse && <Button size="sm" variant="ghost" disabled={revalidating} onClick={onReverse}>Anular erro de registro</Button>}
      <Button size="sm" variant="outline" onClick={event => onDetails(event.currentTarget)} aria-label={`Ver detalhes da recarga de ${formatCnyMinor(row.cnyMinor)}, ${date}`}>
        Ver detalhes <PanelRightOpen size={15} aria-hidden="true" />
      </Button>
    </div>
  </li>;
}

function TopupDetail({ row, open, onClose, trigger, nameOf }: {
  row: Topup;
  open: boolean;
  onClose: () => void;
  trigger: { current: HTMLButtonElement | null };
  nameOf: (id: string) => string;
}) {
  const peopleCount = new Set(row.funders.map(person => person.personId)).size;
  return <Surface sheet fixedFooter mobileFullScreen mobileFocusHeading className="topup-detail" title="Detalhe da recarga" open={open} onOpenChange={next => { if (!next) onClose(); }} returnFocusTo={trigger}>
    <div className="topup-detail-content">
      <section className="topup-detail-identity">
        <p className="muted">Valor da recarga</p>
        <TopupAmount value={row.cnyMinor} />
        {row.reversed && <p>Recarga anulada</p>}
        {row.reason && <p className="topup-description">{row.reason}</p>}
      </section>
      <section>
        <h3>Composição financeira</h3>
        <dl className="topup-detail-facts topup-detail-surface">
          <Fact label="Principal"><Money value={row.principalBrlCents} currency="BRL" /></Fact>
          <Fact label="Taxa"><Money value={row.feeBrlCents} currency="BRL" /></Fact>
        </dl>
      </section>
      <section>
        <h3>Saldo e recuperação</h3>
        <dl className="topup-metrics topup-detail-surface">
          <Fact label="Saldo disponível do lote"><Money value={row.availableCnyMinor} currency="CNY" /></Fact>
          <Fact label="Principal recuperável"><Money value={row.recoverableCnyMinor} currency="CNY" /></Fact>
          <Fact label="Taxa atribuída"><Money value={row.assignedFeeBrlCents} currency="BRL" /></Fact>
          <Fact label="Taxa pendente"><span className={row.pendingFeeBrlCents > 0 ? "topup-pending" : undefined}><Money value={row.pendingFeeBrlCents} currency="BRL" /></span></Fact>
        </dl>
      </section>
      <section>
        <div className="topup-detail-section-heading"><h3>Financiadores</h3><span className="muted">{peopleCount === 1 ? "1 pessoa" : `${peopleCount} pessoas`}</span></div>
        {row.funders.length ? <ul className="topup-funders">
          {row.funders.map((person, index) => <li key={person.creditShareId ?? `${person.personId}:${index}`}>
            <div className="topup-funder-heading"><div><FunderAvatar id={person.personId} name={nameOf(person.personId)} /><strong>{nameOf(person.personId)}</strong></div><strong><Money value={person.cnyMinor} currency="CNY" /></strong></div>
            <dl className="topup-detail-facts">
              <Fact label="Principal"><Money value={person.principalBrlCents} currency="BRL" /></Fact>
              <Fact label="Taxa"><Money value={person.feeBrlCents} currency="BRL" /></Fact>
            </dl>
          </li>)}
        </ul> : <p className="muted">Nenhum financiador informado.</p>}
      </section>
      <section>
        <h3>Registro da operação</h3>
        <dl className="topup-detail-facts">
          <Fact label="Ocorrência">{row.occurredAt ? new Date(row.occurredAt).toLocaleString("pt-BR") : "Não informada"}</Fact>
          <Fact label="Registro">{new Date(row.recordedAt).toLocaleString("pt-BR")}</Fact>
          {row.actorId && <Fact label="Registrado por">{nameOf(row.actorId)}</Fact>}
          <Fact label="Método">{row.method === "pix" ? "PIX" : "Cartão"}</Fact>
          <Fact label="Taxa capturada">{row.feeMode === "percentage" && row.feeBps != null ? `${percentFromBasisPoints(row.feeBps)}%` : row.feeReason || "Não informada"}</Fact>
        </dl>
      </section>
      <section>
        <h3>Comprovante</h3>
        {row.externalReference ? <dl className="topup-detail-facts"><Fact label="Referência externa">{row.externalReference}</Fact></dl> : <p className="muted">Nenhuma referência de comprovante registrada.</p>}
      </section>
    </div>
    <SurfaceFooter><Button variant="outline" onClick={onClose}>Fechar detalhes</Button></SurfaceFooter>
  </Surface>;
}

export function TopupHistory({ account, onRefresh, onRecord }: { account: Account; onRecord?: () => void; onRefresh: () => Promise<void> }) {
  const { data } = useWorkspace();
  const [history, setHistory] = useState<History | null>(null);
  const [failure, setFailure] = useState<{ message: string; cursor?: number } | null>(null);
  const [reverse, setReverse] = useState<Topup | null>(null);
  const [detail, setDetail] = useState<{ id: string; open: boolean } | null>(null);
  const [pending, setPending] = useState<"refresh" | "more" | null>(null);
  const request = useRef<AbortController | null>(null);
  const loaded = useRef<History | null>(null);
  const mounted = useRef(false);
  const trigger = useRef<HTMLButtonElement | null>(null);

  const load = useCallback(async (cursor?: number) => {
    if (!mounted.current || (cursor !== undefined && request.current)) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(cursor === undefined ? "refresh" : "more");
    setFailure(null);

    const getPage = (after?: number) => costRequest<History>(
      `/api/hubbuy/accounts/${account.id}/topups${after === undefined ? "" : `?afterSequence=${after}`}`,
      undefined, data.workspaceId, controller.signal,
    );
    const previous = loaded.current;
    let response = await getPage(cursor);
    if (controller.signal.aborted) return;
    let next = response.ok ? response.data : undefined;
    if (cursor !== undefined && next && previous && next.accountRevision !== previous.accountRevision) {
      response = await getPage();
      if (controller.signal.aborted) return;
      next = response.ok ? response.data : undefined;
    } else if (cursor !== undefined && next && previous) {
      const known = new Set(previous.items.map(row => row.id));
      next = { ...next, items: [...previous.items, ...next.items.filter(row => !known.has(row.id))] };
    }

    // Revalidate the loaded window as one revision, keeping it visible until the replacement is ready.
    if (next && previous) {
      while (next.items.length < previous.items.length && next.nextAfterSequence != null) {
        const page = await getPage(next.nextAfterSequence);
        if (controller.signal.aborted) return;
        if (!page.ok || !page.data || page.data.accountRevision !== next.accountRevision) {
          response = page;
          next = undefined;
          break;
        }
        next = { ...page.data, items: [...next.items, ...page.data.items] };
      }
    }
    if (next) {
      loaded.current = next;
      setHistory(next);
      setDetail(current => current && next.items.some(row => row.id === current.id) ? current : null);
    } else {
      setFailure({ message: response.error ?? "Não foi possível carregar recargas.", cursor });
    }
    request.current = null;
    setPending(null);
  }, [account.id, data.workspaceId]);

  useEffect(() => {
    mounted.current = true;
    const timer = setTimeout(() => void load(), 0);
    return () => {
      mounted.current = false;
      clearTimeout(timer);
      request.current?.abort();
      request.current = null;
    };
  }, [load, account.revision]);

  useEffect(() => {
    if (history && window.location.hash.startsWith("#recarga-")) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [history]);

  const nameOf = (id: string) => data.members.find(member => member.id === id)?.name ?? "Participante";
  const selected = history?.items.find(row => row.id === detail?.id);
  const cursor = history?.nextAfterSequence;
  return <section className="financial-section topup-history" id="recargas" aria-labelledby="recargas-heading">
    <header><h2 id="recargas-heading">Recargas</h2>{onRecord && <Button onClick={onRecord}>Registrar recarga</Button>}</header>
    {!history && !failure && <div className="topup-card topup-skeleton">
      <LoadingStatus><span className="sr-only">Carregando recargas…</span></LoadingStatus>
      <div><Skeleton /><Skeleton /></div>
      <div><Skeleton /><Skeleton /><Skeleton /><Skeleton /></div>
    </div>}
    {history?.items.length === 0 && <p className="muted">Nenhuma recarga registrada nesta conta.</p>}
    {!!history?.items.length && <ol className="topup-list">{history.items.map((row, index) => <TopupCard key={row.id} row={row} index={index} nameOf={nameOf} revalidating={pending === "refresh"}
      onDetails={button => { trigger.current = button; setDetail({ id: row.id, open: true }); }}
      onReverse={row.canReverse ? () => setReverse(row) : undefined} />)}</ol>}
    {failure && <div className="hubbuy-load-error"><p role="alert">{failure.message}</p><Button variant="outline" onClick={() => void load(failure.cursor)}>Tentar carregar recargas</Button></div>}
    {cursor != null && !failure && <Button variant="outline" disabled={pending !== null} aria-busy={pending === "more"} onClick={() => void load(cursor)}><PendingLabel pending={pending === "more"} label="Carregando recargas…">Ver mais recargas</PendingLabel></Button>}
    {selected && <TopupDetail key={selected.id} row={selected} nameOf={nameOf} trigger={trigger} open={detail?.open ?? false} onClose={() => setDetail({ id: selected.id, open: false })} />}
    {reverse && <TopupForm account={{ ...account, revision: history?.accountRevision ?? account.revision }} reversal={reverse} onClose={() => setReverse(null)} onRefresh={async () => { await onRefresh(); await load(); }} />}
  </section>;
}
