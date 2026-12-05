"use client";
import { ReconciliationActionsContext } from "../orders/logistics-package-reconciliation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ArrowRight, ArrowLeftRight, ChevronRight, Ellipsis, Wallet } from "lucide-react";
import { Avatar } from "@/components/shared";
import { favoriteAvatarTone } from "@/components/favorites/favorite-people";
import { LoadingStatus, PendingLabel, Skeleton } from "@/components/ui/loading";
import { PackageSurface } from "./package-surface";
import { AnimatedPackageAmount, PackageConsultations } from "./package-detail-presentation";
import { summarizeFreightFunding } from "./package-funding-summary";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/workspace-provider";
import type { packageFreightServices } from "@/lib/domain/package-freight-services";
import type { packageSettlementServices } from "@/lib/domain/package-settlement-services";
import type { hubbuyTopupServices } from "@/lib/domain/hubbuy-topup-services";
import { formatBrlMinor, formatCnyMinor, parseFinancialMinor } from "@/lib/domain/financial-money";
import { costRequest } from "./package-cost-client";
import { FinancialReviewSurface, inputMoney, localOccurrence, MoneyField, moneyValue, signedMoney } from "./financial-review-surface";
type Freight=Awaited<ReturnType<ReturnType<typeof packageFreightServices>["get"]>>;
type Settlement=Awaited<ReturnType<ReturnType<typeof packageSettlementServices>["get"]>>;
type Topups=Awaited<ReturnType<ReturnType<typeof hubbuyTopupServices>["list"]>>;
type Finance={freight:Freight;settlement:Settlement|null};
type Claim=Settlement["claims"][number];
type Receipt=Settlement["receipts"][number];

function draftMinor(value: string, currency: "CNY" | "BRL") {
  try { return parseFinancialMinor(value, currency); }
  catch { return null; }
}

function FinancialOccurrence({date,setDate,reason,setReason}:{date:string;setDate:(value:string)=>void;reason:string;setReason:(value:string)=>void}){
  return <><label>Ocorrência<input type="datetime-local" required value={date} onChange={event=>setDate(event.target.value)}/></label><label>Motivo / descrição<textarea required minLength={3} maxLength={1000} value={reason} onChange={event=>setReason(event.target.value)}/></label></>;
}
function FreightForm({value,topups,url,onClose,onRefresh,reverse=false}:{value:Finance;topups:Topups["items"];url:string;onClose:()=>void;onRefresh:()=>Promise<void>;reverse?:boolean}){
  const {data}=useWorkspace(),{freight}=value;
  const [currency,setCurrency]=useState<"CNY"|"BRL">(freight.payment?.nativeCurrency??"CNY"),[amount,setAmount]=useState(freight.payment?inputMoney(freight.payment.nativeMinor):"");
  const [balances,setBalances]=useState<Record<string,string>>({}),[lotSelections,setLotSelections]=useState<Record<string,string[]>>({});
  const [external,setExternal]=useState<{personId:string;method:"pix"|"card";native:string;brl:string;pct:string}[]>([]);
  const [feeChoices,setFeeChoices]=useState<Record<string,string>>({}),[reference,setReference]=useState(""),[noReference,setNoReference]=useState(false),[date,setDate]=useState(localOccurrence),[reason,setReason]=useState("");
  const [legacy,setLegacy]=useState(""),[debitId,setDebitId]=useState(""),[suggestionError,setSuggestionError]=useState("");
  const correcting=!!freight.payment;
  const walletTotal=freight.account?.account.balanceCnyMinor??0;
  const assignedBalance=Object.values(balances).reduce((sum, entry)=>sum+(draftMinor(entry,"CNY")??0),0);
  const observedFreight=draftMinor(amount,"CNY")??0;
  const makeCommand=()=>{
    const common={expectedRevision:freight.pkg.revision,expectedAccountRevision:freight.account!.account.revision,occurredAt:new Date(date).toISOString(),reason};
    if(reverse)return {...common,paymentId:freight.payment!.id,confirmedRegistrationError:true};
    return {...common,contentHash:freight.content.hash,nativeCurrency:currency,nativeMinor:moneyValue(amount,currency),balance:currency==="CNY"?Object.entries(balances).flatMap(([personId,cny])=>moneyValue(cny,"CNY")>0?[{personId,cnyMinor:moneyValue(cny,"CNY"),...(lotSelections[personId]?{creditShareIds:lotSelections[personId]}:{})}]:[]):[],external:external.map(row=>({personId:row.personId,method:row.method,nativeMinor:currency==="CNY"?moneyValue(row.native,"CNY"):moneyValue(row.brl,"BRL"),principalBrlCents:moneyValue(row.brl,"BRL"),feeBps:moneyValue(row.pct,"BRL")})),topupFees:Object.entries(feeChoices).filter(([,amount])=>amount.trim()).map(([topupId,amount])=>({topupId,amountBrlCents:moneyValue(amount,"BRL")})),confirmedCrossFunding:false,confirmedObservedPayment:true,externalReference:reference.trim()||null,confirmedNoReference:noReference,replacesPaymentId:freight.payment?.id??null,legacy:legacy==="existing_debit"?{mode:legacy,debitEntryId:debitId}:legacy==="unrecorded"?{mode:legacy,confirmed:true}:null};
  };
  return <FinancialReviewSurface title={reverse?"Anular registro do frete":correcting?"Corrigir financiamento do frete":"Registrar pagamento à HubBuy"} description={reverse?"Compensa o registro incorreto. Isso não afirma que houve devolução real de dinheiro.":"Escolha os titulares e fontes do pagamento observado. A prévia separa custo histórico, saldo e acerto."} url={url} previewOperation={reverse?"freight.reversal.preview":"freight.preview"} confirmOperation={reverse?"freight.reverse":"freight.confirm"} makeCommand={makeCommand} identity={freight.pkg.id} revisionKey={`${freight.pkg.revision}:${freight.account?.account.revision}:${freight.content.hash}`} approval={review=>review.crosses?.length ? {label:"Autorizo os financiamentos entre participantes exibidos nesta prévia.", apply:command=>({...command,confirmedCrossFunding:true})} : undefined} onClose={onClose} onRefresh={onRefresh}>
    {!reverse&&<><div className="financial-fields"><label>Moeda do valor observado<select value={currency} onChange={event=>setCurrency(event.target.value as typeof currency)}><option value="CNY">CNY · saldo ou misto</option><option value="BRL">Somente BRL · pagamento externo</option></select></label><MoneyField label={`Frete total em ${currency}`} value={amount} onChange={setAmount}/></div>
      {correcting&&<p className="muted">O pagamento anterior será compensado e preservado. Recibos existentes permanecem no histórico e exigem revisão do acerto.</p>}
      {currency==="CNY"&&<section><h3>Saldo dos titulares</h3><p className="muted">FIFO dentro dos lotes elegíveis de cada titular. Usar o saldo de outra pessoa exige confirmação na prévia.</p><Button type="button" variant="outline" onClick={()=>{try{let left=moneyValue(amount,"CNY");const next:Record<string,string>={};for(const lot of [...(freight.account?.availableShares??[])].sort((a,b)=>a.sequence-b.sequence||a.id.localeCompare(b.id))){const selected=Math.min(lot.availableCnyMinor,left);next[lot.personId]=inputMoney((next[lot.personId]?moneyValue(next[lot.personId],"CNY"):0)+selected);left-=selected;if(!left)break;}setBalances(next);setLotSelections({});setSuggestionError(left?`Faltam ${formatCnyMinor(left)}; informe o complemento externo.`:"");}catch(error){setSuggestionError((error as Error).message);}}}>Sugerir saldo antigo antes da recarga nova</Button>{suggestionError&&<p role="status">{suggestionError}</p>}<p className="muted">Saldo selecionado {formatCnyMinor(assignedBalance)} · sobra na carteira {formatCnyMinor(Math.max(0,walletTotal-assignedBalance))} · a cobrir {formatCnyMinor(Math.max(0,observedFreight-assignedBalance))}</p>{!correcting&&freight.pkg.accountId&&<Link href={`/packages/accounts?account=${encodeURIComponent(freight.pkg.accountId)}&package=${encodeURIComponent(freight.pkg.id)}#recargas`}>Registrar recarga nesta conta</Link>}<ul>{data.members.filter(member=>Number(draftMinor(balances[member.id]??"0,00","CNY"))>0).map(member=><li key={member.id}>{member.name} · {formatCnyMinor(draftMinor(balances[member.id],"CNY")??0)}</li>)}</ul><details><summary>Personalizar titulares e lotes</summary>{data.members.filter(member=>freight.account?.rights.some(row=>row.personId===member.id&&row.availableCnyMinor>0)).map(member=>{const right=freight.account?.rights.find(row=>row.personId===member.id),lots=freight.account?.availableShares.filter(row=>row.personId===member.id&&row.availableCnyMinor>0)??[];return <div className="financial-person" key={member.id}><MoneyField label={`${member.name} · disponível ${formatCnyMinor(right?.availableCnyMinor??0)}`} value={balances[member.id]??"0,00"} onChange={amount=>setBalances(current=>({...current,[member.id]:amount}))}/>{lots.length>0&&<details><summary>Lotes elegíveis · {member.name}</summary>{lots.map(lot=><label key={lot.id} className="financial-check"><input type="checkbox" checked={!lotSelections[member.id]||lotSelections[member.id].includes(lot.id)} onChange={event=>setLotSelections(current=>{const selected=current[member.id]??lots.map(row=>row.id);return {...current,[member.id]:event.target.checked?[...selected,lot.id]:selected.filter(id=>id!==lot.id)};})}/>Lote {lot.sequence+1} · {formatCnyMinor(lot.availableCnyMinor)} · base {formatBrlMinor(lot.availableHistoricalBrlCents)}</label>)}</details>}</div>;})}</details></section>}
      <section><header><h3>Complementos externos</h3></header><p className="muted">Informe apenas dinheiro pago fora da carteira. Esse valor não cria recarga.</p>{external.map((row,index)=><div key={index} className="financial-person"><label>Financiador<select value={row.personId} onChange={event=>setExternal(current=>current.map((item,i)=>i===index?{...item,personId:event.target.value}:item))}>{data.members.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label>Método<select value={row.method} onChange={event=>setExternal(current=>current.map((item,i)=>i===index?{...item,method:event.target.value as "pix"|"card"}:item))}><option value="pix">PIX</option><option value="card">Cartão</option></select></label><div className="financial-fields">{currency==="CNY"&&<MoneyField label="CNY financiados diretamente" value={row.native} onChange={value=>setExternal(current=>current.map((item,i)=>i===index?{...item,native:value}:item))}/>}<MoneyField label="Principal externo BRL" value={row.brl} onChange={value=>setExternal(current=>current.map((item,i)=>i===index?{...item,brl:value}:item))}/><MoneyField label="Taxa externa (%)" value={row.pct} onChange={value=>setExternal(current=>current.map((item,i)=>i===index?{...item,pct:value}:item))}/></div><Button type="button" variant="ghost" onClick={()=>setExternal(current=>current.filter((_,i)=>i!==index))}>Retirar complemento</Button></div>)}<Button type="button" variant="outline" onClick={()=>setExternal(current=>[...current,{personId:data.currentUser.id,method:"pix",native:"",brl:"",pct:"1,00"}])}>Adicionar complemento externo</Button></section>
      {topups.length>0&&<details><summary>Taxas de recarga · atribuição opcional</summary><p>Em branco: sugestão proporcional ao consumo acumulado. Informe zero para preservar a taxa ou um valor explícito dentro do restante.</p>{topups.filter(row=>!row.reversed).map(row=><label key={row.id}>Recarga {formatCnyMinor(row.cnyMinor)} · taxa pendente {formatBrlMinor(row.pendingFeeBrlCents)}<input inputMode="decimal" placeholder="Sugestão proporcional" value={feeChoices[row.id]??""} onChange={event=>setFeeChoices(current=>({...current,[row.id]:event.target.value}))}/></label>)}</details>}

      {!freight.head&&freight.pkg.freightPaidAt&&<><label>Regularização do frete já pago<select required value={legacy} onChange={event=>setLegacy(event.target.value)}><option value="">Escolha após conferir o extrato</option><option value="existing_debit">Associar débito já registrado, sem nova baixa</option><option value="unrecorded">Confirmei que o fato ainda não está registrado na carteira</option></select></label>{legacy==="existing_debit"&&<label>Débito documentado<select required value={debitId} onChange={event=>setDebitId(event.target.value)}><option value="">Escolher lançamento</option>{freight.eligibleLegacyDebits?.map(row=><option key={row.id} value={row.id}>Saída {formatCnyMinor(row.amountCnyMinor)} · sequência {row.sequence+1}</option>)}</select></label>}</>}
      <label>Referência do pagamento<input value={reference} maxLength={200} onChange={event=>setReference(event.target.value)}/></label>{!reference.trim()&&<label className="financial-check"><input type="checkbox" checked={noReference} onChange={event=>setNoReference(event.target.checked)}/>Conferi o fato e não há referência externa.</label>}
    </>}
    <FinancialOccurrence date={date} setDate={setDate} reason={reason} setReason={setReason}/>
  </FinancialReviewSurface>;
}
function SettlementForm({value,topups,url,onClose,onRefresh}:{value:Finance;topups:Topups["items"];url:string;onClose:()=>void;onRefresh:()=>Promise<void>}){
  const {data}=useWorkspace(),latest=value.settlement?.latest;
  const [policy,setPolicy]=useState(latest?.policy??""),[centralizer,setCentralizer]=useState(latest?.centralizerId??"");
  const [pairMode,setPairMode]=useState("none"),[topupId,setTopupId]=useState(""),[from,setFrom]=useState(latest?.fromCnyMinor?inputMoney(latest.fromCnyMinor):""),[to,setTo]=useState(latest?.toBrlCents?inputMoney(latest.toBrlCents):""),[pairDate,setPairDate]=useState(localOccurrence),[pairReason,setPairReason]=useState("");
  const [date,setDate]=useState(localOccurrence),[reason,setReason]=useState("");
  const payment=value.freight.payment??value.freight.payments.find(row=>row.id===latest?.paymentId),cny=payment?.nativeCurrency==="CNY";
  const makeCommand=()=>{
    if(!policy)throw new Error("Escolha se as obrigações serão diretas ou centralizadas.");
    const chosen=topups.find(row=>row.id===topupId);
    if(pairMode==="topup"&&!chosen)throw new Error("Escolha a recarga de referência.");
    return {expectedRevision:value.freight.pkg.revision,expectedSettlementSequence:latest?.sequence??0,contentHash:value.freight.content.hash,occurredAt:new Date(date).toISOString(),reason,policy:policy==="direct"?{mode:"direct"}:{mode:"centralized",centralizerId:centralizer,confirmedCompensation:false},pair:!cny||pairMode==="none"?null:{fromCnyMinor:pairMode==="topup"?chosen!.cnyMinor:moneyValue(from,"CNY"),toBrlCents:pairMode==="topup"?chosen!.principalBrlCents:moneyValue(to,"BRL"),date:new Date(pairDate).toISOString(),reason:pairReason,topupId:pairMode==="topup"?chosen!.id:null},confirmedRevisionWithReceipts:false};
  };
  return <FinancialReviewSurface title={latest?"Revisar / converter acerto do frete":"Conferir acerto do frete"} description="Escolha a política e a referência de conversão. O custo histórico e os lotes antigos permanecem preservados." url={url} previewOperation="settlement.preview" confirmOperation="settlement.confirm" makeCommand={makeCommand} identity={value.freight.pkg.id} revisionKey={`${value.freight.pkg.revision}:${latest?.sequence}:${value.freight.content.hash}`} confirmLabel="Emitir acerto" approval={(_, command)=>{const policy = command.policy as {mode:string}; const hasReceipts=!!value.settlement?.activeReceipts.length; if(policy.mode!=="centralized"&&!hasReceipts)return; return {label:hasReceipts?"Conferi a compensação, os credores e as baixas dos PIX anteriores nesta prévia.":"Confirmo a compensação e os credores exibidos nesta prévia.",apply:command=>({...command,policy:policy.mode==="centralized"?{...policy,confirmedCompensation:true}:policy,confirmedRevisionWithReceipts:hasReceipts})};}} onClose={onClose} onRefresh={onRefresh}>
    <label>Forma de acerto<select required value={policy} onChange={event=>setPolicy(event.target.value)}><option value="">Escolha explicitamente</option><option value="direct">Cada pessoa paga diretamente a quem deve</option><option value="centralized">Uma pessoa recebe e repassa</option></select></label>
    {policy==="centralized"&&<><label>Centralizador<select required value={centralizer} onChange={event=>setCentralizer(event.target.value)}><option value="">Escolha uma pessoa</option>{data.members.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label></>}
    {cny&&<><label>Conversão para o acerto<select value={pairMode} onChange={event=>setPairMode(event.target.value)}><option value="none">Manter em CNY por enquanto</option><option value="topup">Usar o câmbio de uma recarga</option><option value="manual">Par manual com data e motivo</option></select></label>{pairMode==="topup"&&<label>Recarga de referência<select required value={topupId} onChange={event=>{const id=event.target.value;setTopupId(id);const row=topups.find(item=>item.id===id);if(row){const captured=new Date(row.occurredAt??row.recordedAt);setPairDate(new Date(captured.getTime()-captured.getTimezoneOffset()*60000).toISOString().slice(0,16));setPairReason(`Principal da recarga ${row.externalReference??row.sequence+1}`);}}}><option value="">Escolha a referência</option>{topups.filter(row=>!row.reversed).map(row=><option key={row.id} value={row.id}>{new Date(row.occurredAt??row.recordedAt).toLocaleDateString("pt-BR")} · {value.freight.account?.account.label} · {formatCnyMinor(row.cnyMinor)} → {formatBrlMinor(row.principalBrlCents)}{row.externalReference?` · ${row.externalReference}`:""}</option>)}</select></label>}{pairMode==="manual"&&<div className="financial-fields"><MoneyField label="CNY do par capturado" value={from} onChange={setFrom}/><MoneyField label="BRL do par capturado" value={to} onChange={setTo}/></div>}{pairMode!=="none"&&<><label>Data da referência<input type="datetime-local" required value={pairDate} onChange={event=>setPairDate(event.target.value)}/></label><label>Origem / motivo do par<textarea required minLength={3} value={pairReason} onChange={event=>setPairReason(event.target.value)}/></label><p className="muted">A taxa fica fora do par. Esta referência não reavalia o custo BRL dos créditos antigos.</p></>}</>}
    <FinancialOccurrence date={date} setDate={setDate} reason={reason} setReason={setReason}/>
  </FinancialReviewSurface>;
}
function ReceiptForm({value,claim,original,reverse,statement=false,url,onClose,onRefresh,onRecorded}:{value:Finance;claim?:Claim;original?:Receipt;reverse?:boolean;statement?:boolean;url:string;onClose:()=>void;onRefresh:()=>Promise<void>;onRecorded:()=>void}){
  const {data}=useWorkspace(),settlement=value.settlement!,latest=settlement.latest!;
  const debtor=claim?.debtorId??original!.creditorId,creditor=claim?.creditorId??original!.debtorId;
  const eligible=settlement.claims.filter(row=>row.current&&row.currency==="BRL"&&row.debtorId===debtor&&row.creditorId===creditor&&row.outstandingMinor>0);
  const available = eligible.reduce((sum, row) => sum + row.outstandingMinor, 0);
  const remainingByClaim = () => Object.fromEntries(eligible.map(row => [row.id, inputMoney(row.outstandingMinor)]));
  const [amount,setAmount]=useState(statement ? inputMoney(available) : !claim&&original?inputMoney(settlement.excesses.find(row=>row.receiptId===original.id)?.openBrlCents??0):""),[allocated,setAllocated]=useState<Record<string,string>>(() => statement ? remainingByClaim() : {}),[excess,setExcess]=useState(false),[reference,setReference]=useState(""),[date,setDate]=useState(localOccurrence),[reason,setReason]=useState("");
  const person=(id:string)=>data.members.find(row=>row.id===id)?.name??"Participante";
  const single = eligible.length === 1 ? eligible[0] : undefined;
  const observed = draftMinor(amount, "BRL");
  const allocations = eligible.map(row => single ? Math.min(row.outstandingMinor, observed ?? 0) : draftMinor(allocated[row.id] ?? "", "BRL"));
  const allocatedTotal = allocations.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const projectedBalance = observed !== null && observed > 0 && allocatedTotal === observed
    && allocations.every((value, index) => value !== null && value <= eligible[index].outstandingMinor)
    ? available - allocatedTotal : null;
  const direction = `${person(debtor)} pagou a ${person(creditor)}`;
  const makeCommand=()=>{
    const common={expectedRevision:value.freight.pkg.revision,occurredAt:new Date(date).toISOString(),reason};
    if(reverse)return {...common,receiptId:original!.id,confirmedRegistrationError:true};
    return {...common,versionId:latest.id,debtorId:debtor,creditorId:creditor,amountBrlCents:moneyValue(amount,"BRL"),allocations:Object.entries(single?{[single.id]:inputMoney(Math.min(single.outstandingMinor,moneyValue(amount,"BRL")))}:allocated).flatMap(([claimId,amount])=>moneyValue(amount,"BRL")>0?[{claimId,amountBrlCents:moneyValue(amount,"BRL")}]:[]),confirmedExcess:excess,returnsReceiptId:original?.id??null,externalReference:reference.trim()||null};
  };
  const allocationFields = <>
    <MoneyField label="BRL efetivamente transferidos" value={amount} onChange={next=>{setAmount(next);setExcess(false);}}/>{!original&&<section><p>Em aberto: <strong>{formatBrlMinor(available)}</strong></p><Button type="button" variant="outline" onClick={()=>{setAmount(inputMoney(available));setExcess(false);if(!single)setAllocated(remainingByClaim());}}>Usar valor em aberto</Button>{single&&observed!==null&&<p>Restante após o PIX: <strong>{formatBrlMinor(Math.max(0,available-observed))}</strong></p>}{!single&&eligible.map(row=><MoneyField key={row.id} label={`${row.component==="fee"?"Taxa":"Obrigação"} · aberto ${formatBrlMinor(row.outstandingMinor)}`} value={allocated[row.id]??"0,00"} onChange={value=>setAllocated(current=>({...current,[row.id]:value}))}/>)}{(!single||(observed??0)>available)&&<label className="financial-check"><input type="checkbox" checked={excess} onChange={event=>setExcess(event.target.checked)}/>Houve excesso real. Registrar o valor não alocado como crédito de quem pagou, a devolver.</label>}</section>}
  </>;
  return <FinancialReviewSurface compact={statement && !reverse} confirmLabel={reverse?"Anular registro":statement?"Confirmar registro":"Confirmar PIX"} title={reverse?"Anular registro de transferência":statement?"Registrar repasse":original?"Registrar devolução real de excesso":`Registrar PIX · ${direction}`} description={reverse?"A anulação reabre a capacidade e não afirma devolução bancária.":statement?"Esta ação registra uma transferência já realizada. O Loti não envia dinheiro.":"Registre um fato já ocorrido. O Loti não executa PIX nem altera o saldo HubBuy por esta transferência."} url={url} previewOperation={reverse?"receipt.reversal.preview":"receipt.preview"} confirmOperation={reverse?"receipt.reverse":"receipt.record"} identity={value.freight.pkg.id+(original?.id??claim?.id??"")} makeCommand={makeCommand} revisionKey={`${value.freight.pkg.revision}:${latest.id}`} onClose={onClose} onRefresh={onRefresh} onConfirmed={claim && !reverse ? onRecorded : undefined}>
    {!reverse&&<>{statement ? <>
      <div className="financial-receipt-amount"><small>Valor a registrar</small><strong>{observed === null ? "—" : formatBrlMinor(observed)}</strong><small>Acerto do frete</small></div>
      <div className="financial-receipt-people">
        <div><Avatar name={person(debtor)} /><strong>{person(debtor)}</strong><small>Pagador</small></div>
        <ArrowRight size={18} aria-hidden="true" />
        <div><Avatar name={person(creditor)} /><strong>{person(creditor)}</strong><small>Destinatário</small></div>
      </div>
    </> : <p><strong>{person(debtor)}</strong> pagou a <strong>{person(creditor)}</strong></p>}{statement && !original && <dl className="financial-receipt-parts">
      {eligible.map(row => <div key={row.id}><dt>{row.component === "fee" ? "Taxa do frete" : row.component === "principal" ? "Frete internacional" : "Obrigação do acerto"}</dt><dd>{formatBrlMinor(row.outstandingMinor)}</dd></div>)}
    </dl>}
    {statement ? <details className="financial-receipt-adjustment" onInvalidCapture={event => { event.currentTarget.open = true; }}>
      <summary>Ajustar valor e alocação</summary><div>{allocationFields}</div>
    </details> : allocationFields}
    {statement && projectedBalance !== null && <div className="financial-receipt-balance"><span>Saldo previsto após o registro</span><strong>{formatBrlMinor(projectedBalance)}</strong></div>}
    <label>Referência da transferência<input value={reference} maxLength={200} onChange={event=>setReference(event.target.value)}/></label></>}
    <FinancialOccurrence date={date} setDate={setDate} reason={reason} setReason={setReason}/>
  </FinancialReviewSurface>;
}
function FreightRefundForm({value,refundId,url,onClose,onRefresh}:{value:Finance;refundId?:string;url:string;onClose:()=>void;onRefresh:()=>Promise<void>}){
  const [destination,setDestination]=useState<"wallet"|"external">(value.freight.payment?.nativeCurrency==="CNY"?"wallet":"external"),[amount,setAmount]=useState(""),[brl,setBrl]=useState(""),[reference,setReference]=useState(""),[date,setDate]=useState(localOccurrence),[reason,setReason]=useState("");
  const makeCommand=()=>{const common={expectedRevision:value.freight.pkg.revision,expectedAccountRevision:value.freight.account!.account.revision,occurredAt:new Date(date).toISOString(),reason};return refundId?{...common,refundId,confirmedRegistrationError:true}:{...common,nativeMinor:moneyValue(amount,value.freight.payment!.nativeCurrency),destination,actualBrlCents:destination==="external"?moneyValue(brl,"BRL"):null,externalReference:reference,confirmedReceived:true};};
  return <FinancialReviewSurface title={refundId?"Anular registro de devolução do frete":"Registrar devolução recebida do frete"} description={refundId?"Compensa um erro de registro. Crédito já consumido exige corrigir as operações dependentes.":"Registre somente um recebimento real. A taxa original não é devolvida por inferência."} url={url} previewOperation={refundId?"refund.reversal.preview":"refund.preview"} confirmOperation={refundId?"refund.reverse":"refund.record"} identity={value.freight.pkg.id+(refundId??"")} makeCommand={makeCommand} onClose={onClose} onRefresh={onRefresh}>
    {!refundId&&<><MoneyField label={`Principal devolvido em ${value.freight.payment!.nativeCurrency}`} value={amount} onChange={setAmount}/><label>Destino recebido<select value={destination} onChange={event=>setDestination(event.target.value as typeof destination)}>{value.freight.payment?.nativeCurrency==="CNY"&&<option value="wallet">Carteira HubBuy, em CNY</option>}<option value="external">Recebimento fora da carteira, em BRL</option></select></label>{destination==="external"&&<MoneyField label="BRL efetivamente recebidos" value={brl} onChange={setBrl}/>}<label>Referência do recebimento<input required maxLength={200} value={reference} onChange={event=>setReference(event.target.value)}/></label></>}
    <FinancialOccurrence date={date} setDate={setDate} reason={reason} setReason={setReason}/>
  </FinancialReviewSurface>;
}
function FreightCalculationHistory({ freight, url, view }: { freight: Freight; url: string; view: "history" | "calculation" }){
  const {data}=useWorkspace();
  type Page=Awaited<ReturnType<ReturnType<typeof packageFreightServices>["allocations"]>>;
  const [selection,setSelection]=useState(freight.payment?.id??freight.payments.at(-1)?.id??""),[page,setPage]=useState<Page|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const person=(id:string)=>data.members.find(row=>row.id===id)?.name??"Participante";
  async function load(offset=0){setBusy(true);const response=await costRequest<Page>(`${url}?view=allocations&paymentId=${encodeURIComponent(selection)}&offset=${offset}`,undefined,data.workspaceId);if(response.ok&&response.data){setPage(prior=>offset&&prior?{...response.data!,items:[...prior.items,...response.data!.items]}:response.data!);setError("");}else setError(response.error??"Não foi possível carregar o rateio.");setBusy(false);}
  if (view === "history") return <details><summary>Versões de financiamento</summary><ol className="financial-history">{freight.payments.map(payment=>{const operation=freight.operations.find(row=>row.id===payment.operationId),reversal=freight.paymentReversals.find(row=>row.paymentId===payment.id);return <li key={payment.id}><strong>{payment.nativeCurrency==="CNY"?formatCnyMinor(payment.nativeMinor):formatBrlMinor(payment.nativeMinor)} · custo original {formatBrlMinor(payment.principalBrlCents+payment.feeBrlCents)}{reversal?" · compensado":" · vigente"}</strong><p>{operation?.reason} · por {operation?person(operation.actorId):"Participante"} · {operation?.occurredAt?new Date(operation.occurredAt).toLocaleString("pt-BR"):"Ocorrência não informada"}</p>{reversal&&<p>Anulação: {freight.operations.find(row=>row.id===reversal.operationId)?.reason}</p>}</li>;})}</ol></details>;
  return <div className="financial-form"><label>Pagamento para conferir<select disabled={busy} value={selection} onChange={event=>{setSelection(event.target.value);setPage(null);}}>{freight.payments.map((payment,index)=><option key={payment.id} value={payment.id}>Registro {index+1} · {payment.nativeCurrency==="CNY"?formatCnyMinor(payment.nativeMinor):formatBrlMinor(payment.nativeMinor)}</option>)}</select></label><p className="muted">Matriz capturada no pagamento ou na última revisão do acerto. Cada parcela mantém sua fonte, unidade e participante.</p><Button size="sm" variant="outline" disabled={busy||!selection} aria-busy={busy} onClick={()=>void load()}><PendingLabel pending={busy} label="Carregando parcelas…">Conferir cálculo por unidade</PendingLabel></Button>{error&&<p role="alert">{error}</p>}{page&&<><ul aria-label="Parcelas capturadas">{page.items.map(row=><li key={row.id}>{page.labels?.[row.costItemId]??"Produto"} · unidade {row.unitIndex+1} · {person(row.personId)} · {row.component==="native"?"Obrigação nativa":row.component==="historical"?"Base histórica":"Taxa"}: {row.component==="native"&&page.nativeCurrency==="CNY"?formatCnyMinor(row.amountMinor):formatBrlMinor(row.amountMinor)}</li>)}</ul>{page.nextOffset!==null&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>void load(page.nextOffset!)}>Carregar mais parcelas</Button>}</>}</div>;
}
type Consultation = "funding" | "settlement" | "calculation" | "history";
type ReceiptAction = { claim?: Claim; original?: Receipt; reverse?: boolean; statement?: boolean };

function FinanceMenu({ label, children }: { label: string; children: ReactNode }) {
  return <Menu.Root>
    <Menu.Trigger asChild><Button type="button" variant="ghost" size="icon" aria-label={label}><Ellipsis size={18} /></Button></Menu.Trigger>
    <Menu.Portal><Menu.Content align="end" sideOffset={6} className="package-finance-menu">{children}</Menu.Content></Menu.Portal>
  </Menu.Root>;
}

function Participant({ id, name, image }: { id: string; name: string; image?: string | null }) {
  const [failedImage, setFailedImage] = useState<string>();
  return <span className="package-person">
    <span className="package-person-avatar" data-tone={favoriteAvatarTone(id)}>{image && image !== failedImage
      ? <Image src={image} alt="" unoptimized width={28} height={28} onError={() => setFailedImage(image)} />
      : <Avatar name={name} />}</span>
    <strong>{name}</strong>
  </span>;
}

function FundingDistribution({ people, person, format, net }: {
  people: readonly { personId: string; nativeMinor: number }[];
  person: (id: string) => string;
  format: (minor: number) => string;
  net: boolean;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const previous = useRef<Map<string, { start: number; size: number }> | null>(null);
  const signature = people.map(row => `${row.personId}:${row.nativeMinor}`).join("|");

  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const row = element.getBoundingClientRect();
    if (!row.width) return;
    const segments = Array.from(element.querySelectorAll<HTMLElement>("[data-funder]"));
    const next = new Map(segments.map(segment => {
      const box = segment.getBoundingClientRect();
      return [segment.dataset.funder!, { start: (box.left - row.left) / row.width, size: box.width / row.width }];
    }));
    const current = previous.current;
    previous.current = next;
    if (!current || preference.matches) return;
    const animations = segments.flatMap(segment => {
      const id = segment.dataset.funder!;
      const target = next.get(id)!;
      const origin = current.get(id) ?? { start: target.start, size: 0 };
      if (!target.size || (origin.start === target.start && origin.size === target.size)) return [];
      return [segment.animate([
        { transform: `translateX(${(origin.start - target.start) * row.width}px) scaleX(${origin.size / target.size})` },
        { transform: "translateX(0) scaleX(1)" },
      ], { duration: 360, easing: "cubic-bezier(.2,.7,.2,1)" })];
    });
    const cancel = () => animations.forEach(animation => animation.cancel());
    preference.addEventListener("change", cancel);
    return () => {
      cancel();
      preference.removeEventListener("change", cancel);
    };
  }, [signature]);

  return <div ref={bar} className="package-funding-bar" role="img"
    aria-label={`Distribuição ${net ? "líquida " : ""}do principal: ${people.map(row => `${person(row.personId)} ${format(row.nativeMinor)}`).join("; ")}`}>
    {people.map(row => <span key={row.personId} data-funder={row.personId} data-tone={favoriteAvatarTone(row.personId)}
      style={{ flexGrow: row.nativeMinor, flexBasis: 0 }} />)}
  </div>;
}

export type FreightOverview = {
  funding: ReactNode;
  settlementContext?: string;
  settlementValue?: ReactNode;
  receivableOnly?: boolean;
  onPayment?: () => void;
  onHistory: () => void;
  onCalculation?: () => void;
};

export function FreightFinancePanel({ packageId, revision, onRefresh, packageHistory, renderOverview, participants, showManagement = true, showManagementCards = true }: {
  packageId: string;
  revision: number;
  onRefresh: () => Promise<void>;
  packageHistory: ReactNode;
  renderOverview?: (finance: FreightOverview) => ReactNode;
  participants?: ReactNode;
  showManagement?: boolean;
  showManagementCards?: boolean;
}) {
  const {data} = useWorkspace();
  const [value, setValue] = useState<Finance | null>(null);
  const [topups, setTopups] = useState<Topups | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [action, setAction] = useState<"freight" | "issue" | "reverse" | null>(null);
  const [receipt, setReceipt] = useState<ReceiptAction | null>(null);
  const [refundAction, setRefundAction] = useState<{ refundId?: string } | null>(null);
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [beneficiariesOpen, setBeneficiariesOpen] = useState(false);
  const [receiptFeedback, setReceiptFeedback] = useState(0);
  const settlementEntry = useRef<HTMLButtonElement>(null);
  const receiptTrigger = useRef<HTMLElement | null>(null);
  const receiptSucceeded = useRef(false);
  const pendingList = useRef<HTMLUListElement>(null);
  const priorPending = useRef<Map<string, number> | null>(null);
  const pendingSignature = value?.settlement?.claims.filter(row => row.current && row.outstandingMinor > 0)
    .slice(0, 2).map(row => row.id).join("|") ?? "";
  const [consultationTrigger, setConsultationTrigger] = useState<HTMLElement | null>(null);
  const latestRequest = useRef(0);
  const initialAnchor = useRef(false);
  const url = `/api/logistics/packages/${packageId}/finance`;

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setRefreshing(true);
    const response = await costRequest<Finance>(url, undefined, data.workspaceId);
    if (request !== latestRequest.current) return;
    setRefreshing(false);
    if (!response.ok || !response.data) {
      setError(response.error ?? "Não foi possível carregar o financeiro do frete.");
      return;
    }
    setValue(response.data);
    setError("");
    const accountId = response.data.freight.pkg.accountId;
    if (!accountId) {
      setTopups(null);
      return;
    }
    const history = await costRequest<Topups>(`/api/hubbuy/accounts/${accountId}/topups`, undefined, data.workspaceId);
    if (request === latestRequest.current) setTopups(history.ok && history.data ? history.data : null);
  }, [url, data.workspaceId]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(timer);
      latestRequest.current += 1;
    };
  }, [load, revision]);

  function openConsultation(next: Consultation) {
    setConsultationTrigger(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (next === "funding") setBeneficiariesOpen(false);
    setConsultation(next);
  }

  useEffect(() => {
    if (!value) return;
    function followAnchor() {
      const hash = window.location.hash.slice(1);
      if (hash.startsWith("cobranca-") && !document.getElementById(hash)) setConsultation("settlement");
      if (hash === "historico-acertos") setConsultation("history");
      if (hash.startsWith("cobranca-") || hash === "acerto-frete" || hash === "pagamento-hubbuy") {
        (document.getElementById(hash) ?? document.getElementById("acerto-frete"))?.scrollIntoView();
      }
    }
    if (!initialAnchor.current) {
      initialAnchor.current = true;
      followAnchor();
    }
    window.addEventListener("hashchange", followAnchor);
    return () => window.removeEventListener("hashchange", followAnchor);
  }, [value]);

  useLayoutEffect(() => {
    const rows = Array.from(pendingList.current?.querySelectorAll("li") ?? []);
    const offsets = new Map(rows.map(row => [row.id, row.offsetTop]));
    const before = priorPending.current;
    priorPending.current = offsets;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!before || preference.matches) return;
    const animations = rows.flatMap(row => {
      const offset = before.get(row.id);
      if (offset === undefined) return [row.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 200 })];
      const movement = offset - row.offsetTop;
      return movement ? [row.animate([{ transform: `translateY(${movement}px)` }, { transform: "translateY(0)" }],
        { duration: 220, easing: "ease-out" })] : [];
    });
    const cancel = () => animations.forEach(animation => animation.cancel());
    preference.addEventListener("change", cancel);
    return () => { cancel(); preference.removeEventListener("change", cancel); };
  }, [pendingSignature]);

  function openReceipt(next: ReceiptAction) {
    receiptTrigger.current = consultation ? consultationTrigger : document.activeElement as HTMLElement;
    receiptSucceeded.current = false;
    setReceiptFeedback(0);
    setConsultation(null);
    setReceipt(next);
  }

  function openRefund(refundId?: string) {
    setConsultation(null);
    setRefundAction({ refundId });
  }

  function showReceiptSuccess() {
    receiptSucceeded.current = true;
    setReceiptFeedback(current => current + 1);
  }

  function closeReceipt() {
    setReceipt(null);
    const preferred = receiptTrigger.current;
    requestAnimationFrame(() => {
      const target = preferred?.isConnected && !receiptSucceeded.current ? preferred
        : document.getElementById("package-person-freight") ?? settlementEntry.current;
      target?.focus({ preventScroll: true });
    });
  }

  const refresh = async () => {
    await Promise.all([onRefresh(), load()]);
  };
  const person = (id: string) => data.members.find(row => row.id === id)?.name ?? "Participante";

  if (!value && !showManagement && renderOverview) return <>
    {renderOverview({
      funding: <section className="package-v22-card" data-neutral="true"><h2>Financiamento do frete</h2>
        {error ? <><p role="alert">{error}</p><Button variant="outline" onClick={() => void load()}>Tentar novamente</Button></>
          : <LoadingStatus>Carregando financiamento…</LoadingStatus>}
      </section>,
      onHistory: () => openConsultation("history"),
    })}
    <PackageSurface key="consultation" sheet title="Histórico e recibos" open={consultation === "history"}
      onOpenChange={open => { if (!open) setConsultation(null); }} className="financial-sheet package-finance-consultation" returnFocusTo={{ current: consultationTrigger }}>
      {packageHistory}
    </PackageSurface>
  </>;
  if (!value) return <>
    {showManagement && participants && <div id="package-panel-participants" role="tabpanel" aria-labelledby="package-tab-participants">{participants}</div>}
    <section className="package-finance" aria-labelledby="package-finance-title" hidden={!showManagementCards}>
      <h2 id="package-finance-title">Gestão financeira</h2>
      {error ? <div role="alert">
        <p>{error}</p>
        <Button variant="outline" disabled={refreshing} onClick={() => void load()}>Tentar novamente</Button>
      </div> : <>
        <LoadingStatus className="sr-only">Carregando a gestão financeira…</LoadingStatus>
        <div className="package-finance-grid" aria-busy="true">
          {["Financiamento do frete", "Acerto do frete"].map(title => <div key={title} className="package-finance-card">
            <h3>{title}</h3><Skeleton className="package-finance-skeleton-amount" /><Skeleton className="package-finance-skeleton-body" />
          </div>)}
        </div>
      </>}
    </section>
    <PackageConsultations history={packageHistory} />
  </>;

  const {freight, settlement} = value;
  const payment = freight.payment;
  const claims = settlement?.claims.filter(row => row.current) ?? [];
  const pending = claims.filter(row => row.outstandingMinor > 0);
  const completed = claims.filter(row => row.outstandingMinor === 0);
  const orderedClaims = [...pending, ...completed];
  const outstanding = (["BRL", "CNY"] as const).map(currency => ({
    currency,
    total: pending.filter(row => row.currency === currency).reduce((sum, row) => sum + row.outstandingMinor, 0),
    format: currency === "BRL" ? formatBrlMinor : formatCnyMinor,
  })).filter(row => claims.some(claim => claim.currency === row.currency));
  const mutable = freight.pkg.reviewState === "confirmed" && !freight.pkg.financialClosedAt && freight.pkg.stage === "preparing";
  const canRecord = (id: string) => !freight.pkg.financialClosedAt && !error && !refreshing && !!settlement?.latest && !settlement.needsReview
    && claims.some(row => row.id === id && row.currency === "BRL" && row.outstandingMinor > 0)
    && (settlement.latest.fromCnyMinor !== null || freight.payments.find(row => row.id === settlement.latest?.paymentId)?.nativeCurrency !== "CNY");
  const canReverse = (id: string) => !freight.pkg.financialClosedAt && !error && !refreshing && !!settlement?.activeReceipts.some(row => row.id === id)
    && !settlement.activeReceipts.some(row => row.returnsReceiptId === id);
  const canIssue = !!freight.pkg.contentClosedAt && (!!payment || !!settlement?.latest);
  const accountReady = freight.account?.reconciled && freight.account.account.status === "active";
  const ownPosition = settlement?.latest?.centralizerId === data.currentUser.id
    ? settlement.calculation.find(row => row.personId === data.currentUser.id)
    : undefined;
  const nativeFormat = payment?.nativeCurrency === "CNY" ? formatCnyMinor : formatBrlMinor;
  const funding = summarizeFreightFunding(freight.sources);
  const historyCost = freight.sources.reduce((sum, row) => sum + row.principalBrlCents + row.feeBrlCents, 0);
  const hasRefund = freight.activeRefundIds.length > 0;
  const noPayment = freight.pkg.freightPaidAt
    ? "Confira o extrato e vincule o débito existente."
    : accountReady ? "Aguardando o registro do pagamento." : "Associe uma conta HubBuy conciliada para registrar o pagamento.";
  const historyTitle = {
    funding: "Detalhes do financiamento",
    settlement: "Acertos do frete",
    calculation: "Memória de cálculo",
    history: "Histórico e recibos",
  };
  const originalFunding = freight.originalSources;
  const historicalParticipant = (id: string) => {
    const member = freight.participants.find(row => row.id === id);
    return <Participant id={id} name={member?.name ?? person(id)} image={member?.image} />;
  };
  const funderIds = [...new Set(originalFunding.map(row => row.personId))];
  const fundingSourceLabels = { balance: "Saldo HubBuy", pix: "PIX externo", card: "Cartão externo", topup_fee: "Taxa de recarga" };
  const historicalTotal = payment ? payment.principalBrlCents + payment.feeBrlCents : 0;
  const allocationsByBeneficiary = new Map<string, number>();
  const sourceOwners = new Map(originalFunding.map(row => [row.id, row.personId]));
  let selfFunded = 0;
  for (const row of freight.historicalAllocation) {
    if (sourceOwners.get(row.sourceId) === row.personId) selfFunded += row.cents;
    else allocationsByBeneficiary.set(row.personId, (allocationsByBeneficiary.get(row.personId) ?? 0) + row.cents);
  }
  const othersFunded = [...allocationsByBeneficiary.values()].reduce((total, amount) => total + amount, 0);
  const fundingSplitKnown = selfFunded + othersFunded === historicalTotal;
  const conversion = settlement?.latest?.paymentId === payment?.id ? settlement?.latest : undefined;
  const paymentOperation = payment && freight.operations.find(row => row.id === payment.operationId);
  const historicalRate = payment?.nativeCurrency === "CNY" ? new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL", maximumFractionDigits: 4,
  }).format(payment.principalBrlCents / payment.nativeMinor) : null;
  const historicalSplit = fundingSplitKnown && historicalTotal > 0 && <>
    <div className="package-v22-funding-bar" aria-hidden="true"><span style={{ width: `${selfFunded / historicalTotal * 100}%` }} /></div>
    <dl className="package-v22-funding-split">
      <div><dt>Parcela própria</dt><dd>{formatBrlMinor(selfFunded)}</dd></div>
      <div><dt>Financiado para outros</dt><dd>{formatBrlMinor(othersFunded)}</dd></div>
    </dl>
  </>;
  const fundingContext = freight.pkg.freightState === "no_charge" ? "Frete sem cobrança."
    : freight.pkg.freightCents === null ? "Aguardando orçamento do frete."
    : freight.pkg.freightFeeCents === null ? "Aguardando informação da taxa do frete."
    : noPayment;
  const due = (role: "debtorId" | "creditorId") => (["BRL", "CNY"] as const).flatMap(currency => {
    const total = pending.filter(row => row[role] === data.currentUser.id && row.currency === currency)
      .reduce((amount, row) => amount + row.outstandingMinor, 0);
    return total ? [currency === "BRL" ? formatBrlMinor(total) : formatCnyMinor(total)] : [];
  });
  const payable = due("debtorId");
  const receivable = due("creditorId");
  const settlementContext = settlement?.needsReview ? "Acerto precisa de revisão"
    : settlement?.latest ? pending.length ? "Acerto em aberto" : "Saldo quitado"
    : payment ? "Sem acerto vigente" : freight.pkg.freightPaidAt ? "Vincule o pagamento para conferir os repasses" : undefined;
  const settlementValue = [...payable.map(amount => `A pagar · ${amount}`), ...receivable.map(amount => `A receber · ${amount}`)];

  return <>
    {renderOverview?.({
      funding: <section className="package-v22-card package-v22-funding" data-neutral={!payment}>
        <h2>{payment ? <button type="button" onClick={() => openConsultation("funding")} aria-haspopup="dialog">Financiamento do frete <ChevronRight size={16} aria-hidden="true" /></button> : "Financiamento do frete"}</h2>
        {payment ? <>
          <div className="package-v22-funding-summary"><div><small>Valor financiado</small><strong>{formatBrlMinor(historicalTotal)}</strong></div>
            <div><ul className="package-v22-funders">{funderIds.map(id => <li key={id}>{historicalParticipant(id)}</li>)}</ul></div></div>
          {historicalSplit}
        </> : <p>{fundingContext}</p>}
        {error && <p role="alert">{error} <button type="button" onClick={() => void load()}>Tentar novamente</button></p>}
      </section>,
      settlementContext,
      settlementValue: settlementValue.length ? settlementValue.map(line => <span className="block" key={line}>{line}</span>) : undefined,
      receivableOnly: receivable.length > 0 && payable.length === 0,
      onPayment: mutable && accountReady && !error && !payment ? () => setAction("freight") : undefined,
      onHistory: () => openConsultation("history"),
      onCalculation: freight.payments.length ? () => openConsultation("calculation") : undefined,
    })}
    {showManagement && <div id="package-panel-participants" role={renderOverview ? "tabpanel" : undefined} aria-labelledby={renderOverview ? "package-tab-participants" : undefined}>
    {!showManagementCards && receiptFeedback > 0 && <p className="package-v22-card" role="status">Repasse registrado.</p>}
    <ReconciliationActionsContext.Provider value={{
      canRecord,
      record: id => {
        const claim = claims.find(row => row.id === id);
        if (claim && canRecord(id)) openReceipt({ claim, statement: true });
      },
      canReverse,
      reverse: id => {
        const original = settlement?.activeReceipts.find(row => row.id === id);
        if (original && canReverse(id)) openReceipt({ original, reverse: true });
      },
    }}>{participants}</ReconciliationActionsContext.Provider>
    <section className="package-finance" aria-labelledby="package-finance-title" hidden={!showManagementCards}>
      <h2 id="package-finance-title">Gestão financeira</h2>
      <p className="package-section-description">Financiamento e acertos entre participantes.</p>
      {error && <div className="package-finance-error" role="alert">
        <p>{error}</p><Button variant="outline" disabled={refreshing} onClick={() => void load()}>Tentar novamente</Button>
      </div>}
      <div className="package-finance-grid">
        <section id="pagamento-hubbuy" tabIndex={-1} className="package-finance-card" aria-labelledby="freight-finance-title">
          <header>
            <h3 id="freight-finance-title"><Wallet size={16} aria-hidden="true" /> Financiamento do frete</h3>
            {payment && !freight.pkg.financialClosedAt && <FinanceMenu label="Ações do financiamento">
              {mutable && accountReady && <>
                <Menu.Item disabled={!!error} onSelect={() => setAction("freight")}>Corrigir financiamento</Menu.Item>
                <Menu.Item disabled={!!error} onSelect={() => setAction("reverse")}>Anular erro de registro do frete</Menu.Item>
              </>}
              <Menu.Item disabled={!!error} onSelect={() => openRefund()}>Registrar devolução recebida do frete</Menu.Item>
            </FinanceMenu>}
          </header>
          <div className="package-finance-value">
            <p>{payment ? "Pagamento registrado" : "Sem pagamento registrado"}</p>
            {payment && <>
              <strong><AnimatedPackageAmount minor={payment.nativeMinor} format={nativeFormat} currency={payment.nativeCurrency} /></strong>
              <small>{hasRefund ? "Custo histórico após devoluções" : "Custo histórico"} · <AnimatedPackageAmount minor={historyCost} format={formatBrlMinor} /></small>
            </>}
          </div>
          {payment ? <div className="package-finance-body">
            <div className="package-finance-list-heading"><strong>Quem financiou o principal</strong><small>{funding.people.length} {funding.people.length === 1 ? "participante" : "participantes"}</small></div>
            {funding.distributionTotal > 0 && <FundingDistribution people={funding.people} person={person} format={nativeFormat} net={hasRefund} />}
            {funding.people.length ? <ul className="package-finance-people">
              {funding.people.slice(0, 4).map(row => <li key={row.personId}>
                <Participant id={row.personId} name={person(row.personId)} />
                <strong>{nativeFormat(row.nativeMinor)}</strong>
              </li>)}
            </ul> : <p className="package-section-description">Sem principal vigente para distribuir.</p>}
            {!freight.pkg.contentClosedAt && <small>Rateio provisório enquanto o conteúdo estiver aberto.</small>}
          </div> : <p className="package-section-description">{noPayment}</p>}
          <footer>
            {payment ? <>
              <small>Taxa registrada · {formatBrlMinor(payment.feeBrlCents)}</small>
              <button type="button" className="package-finance-link" aria-haspopup="dialog" onClick={() => openConsultation("funding")}>
                {funding.people.length > 4 ? `Ver todos os ${funding.people.length} participantes` : "Ver detalhes"}
              </button>
            </> : mutable && accountReady && <Button id="freight-record" disabled={!!error} onClick={() => setAction("freight")}>
              {freight.pkg.freightPaidAt ? "Vincular pagamento anterior" : "Registrar pagamento à HubBuy"}
            </Button>}
          </footer>
        </section>

        <section id="acerto-frete" tabIndex={-1} className="package-finance-card" aria-labelledby="freight-settlement-title">
          <header>
            <h3 id="freight-settlement-title"><ArrowLeftRight size={16} aria-hidden="true" /> Acerto do frete</h3>
            {settlement?.latest && <FinanceMenu label="Ações do acerto">
              <Menu.Item id="settlement-review" disabled={!canIssue || !!error} onSelect={() => setAction("issue")}>Revisar / converter acerto</Menu.Item>
            </FinanceMenu>}
          </header>
          <div className="package-finance-value">
            {settlement?.latest ? <>
              <p>Total em aberto</p>
              {outstanding.length > 0 && <strong>{outstanding.map(row => <AnimatedPackageAmount key={row.currency}
                currency={row.currency} minor={row.total} format={row.format} />)}</strong>}
              <small>{pending.length ? `${pending.length} ${pending.length === 1 ? "pendência" : "pendências"} de pagamento` : "Sem saldo em aberto"}</small>
            </> : <p>{settlement ? "Acerto ainda não registrado" : "Acerto indisponível neste pacote"}</p>}
          </div>
          <div className="package-finance-body">
            {settlement?.needsReview && <p role="status">Revisão pendente. Novas baixas estão bloqueadas.</p>}
            {!canIssue && settlement && <p className="package-section-description">
              {!freight.pkg.contentClosedAt && <><a href="#orders-package-content-title">Feche o conteúdo</a> para emitir o acerto. </>}
              {!payment && <a href="#pagamento-hubbuy">Registre o pagamento à HubBuy.</a>}
            </p>}
            {!!pending.length && <ul ref={pendingList} className="package-transfer-list">
              {pending.slice(0, 2).map(claim => <li id={`cobranca-${claim.id}`} key={claim.id} tabIndex={-1}>
                <Participant id={claim.debtorId} name={person(claim.debtorId)} />
                <strong className="package-transfer-amount">{signedMoney(claim.outstandingMinor, claim.currency)}</strong>
                <small>Deve pagar a {person(claim.creditorId)}{claim.outstandingMinor < claim.amountMinor ? " · parcial" : ""}</small>
                {claim.currency === "BRL" && <Button size="sm" variant="outline"
                  disabled={!!error || settlement!.needsReview || (!settlement!.latest?.fromCnyMinor && freight.payments.find(row => row.id === settlement!.latest?.paymentId)?.nativeCurrency === "CNY")}
                  onClick={() => openReceipt({claim})}>Registrar transferência</Button>}
              </li>)}
            </ul>}
            <div role="status" className="package-receipt-status">
              {receiptFeedback > 0 && <span key={receiptFeedback}>Transferência registrada.</span>}
            </div>
          </div>
          <footer>
            {settlement?.latest ? <>
              <small>{completed.length ? `${completed.length} ${completed.length === 1 ? "acerto concluído" : "acertos concluídos"}` : `Versão ${settlement.latest.sequence}`}</small>
              <button type="button" ref={settlementEntry} className="package-finance-link" aria-haspopup="dialog" onClick={() => openConsultation("settlement")}>Ver todos</button>
            </> : settlement && <Button id="settlement-review" size="sm" disabled={!canIssue || !!error} onClick={() => setAction("issue")}>Conferir acerto</Button>}
          </footer>
        </section>
      </div>
    </section>

    {!renderOverview && <PackageConsultations onHistory={() => openConsultation("history")}
      onCalculation={() => openConsultation("calculation")} />}
    </div>}

    <PackageSurface key="consultation" sheet={consultation !== "funding"} open={!!consultation} title={consultation ? historyTitle[consultation] : "Consulta"}
      onOpenChange={open => { if (!open) setConsultation(null); }} className={consultation === "funding" ? "package-v22-funding-dialog" : "financial-sheet package-finance-consultation"} returnFocusTo={{ current: consultationTrigger }}>
      {consultation === "funding" && payment && <>
        <div className="package-v22-funding-hero">
          <div><small>Total financiado</small><strong>{formatBrlMinor(historicalTotal)}</strong></div>
          <span>Registrado</span>
          <ul className="package-v22-funders">{funderIds.map(id => {
            const sources = originalFunding.filter(source => source.personId === id);
            const total = sources.reduce((sum, source) => sum + source.principalBrlCents + source.feeBrlCents, 0);
            return <li key={id}>
              <div>{historicalParticipant(id)}<small>{[...new Set(sources.map(source => fundingSourceLabels[source.kind]))].join(" · ")}</small></div>
              <strong>{formatBrlMinor(total)}</strong>
            </li>;
          })}</ul>
        </div>
        <section className="package-v22-funding-breakdown">
          <button type="button" aria-expanded={beneficiariesOpen} aria-controls="funding-beneficiaries" onClick={() => setBeneficiariesOpen(!beneficiariesOpen)}>
            Distribuição do financiamento <ChevronRight size={15} aria-hidden="true" />
          </button>
          {historicalSplit}
          <div id="funding-beneficiaries" hidden={!beneficiariesOpen}>
            {freight.historicalAllocation.length > 0 ? <ul className="package-finance-people">{[...new Set(freight.historicalAllocation.map(row => row.personId))].map(id => <li key={id}>
              {historicalParticipant(id)}<strong>{formatBrlMinor(freight.historicalAllocation.filter(row => row.personId === id).reduce((total, row) => total + row.cents, 0))}</strong>
            </li>)}</ul> : <p>Distribuição por beneficiário indisponível.</p>}
          </div>
        </section>
        <section className="package-v22-payment-composition"><h3>Composição do pagamento</h3>
          <dl>
            <div><dt>Frete internacional</dt><dd>{formatBrlMinor(payment.principalBrlCents)}</dd></div>
            <div><dt>Taxa do frete</dt><dd>{formatBrlMinor(payment.feeBrlCents)}</dd></div>
          </dl>
        </section>
        <details><summary>Conversão monetária</summary>
          <p>{nativeFormat(payment.nativeMinor)} · {formatBrlMinor(payment.principalBrlCents)} de principal histórico</p>
          {historicalRate && <p>Equivalência implícita de {historicalRate}/CNY.</p>}
          {paymentOperation?.occurredAt && <p>Pagamento em {formatRecordedAt(paymentOperation.occurredAt)}.</p>}
          {conversion?.fromCnyMinor && conversion.toBrlCents && <div>
            <p>Referência do acerto · {formatCnyMinor(conversion.fromCnyMinor)} para {formatBrlMinor(conversion.toBrlCents)}</p>
            {conversion.pairDate && <p>{formatRecordedAt(conversion.pairDate)}</p>}
            {conversion.pairReason && <p>{conversion.pairReason}</p>}
            {conversion.pairTopupId && <p>Referência vinculada a uma recarga HubBuy.</p>}
          </div>}
        </details>
        {freight.pkg.accountId
          ? <Link className="package-finance-link" href={{ pathname: "/packages/accounts", query: { account: freight.pkg.accountId, package: packageId }, hash: "hubbuy-statement-title" }}>Histórico de créditos</Link>
          : <button type="button" className="package-finance-link" onClick={() => setConsultation("history")}>Histórico de créditos</button>}
      </>}
      {consultation === "settlement" && settlement && <div className="financial-section">
        <p>Frete e taxa são distribuídos por unidade física e pelos pesos preservados do item. O acerto convertido pode diferir do custo histórico em BRL.</p>
        {settlement.latest && <p>Versão {settlement.latest.sequence} · {settlement.latest.policy === "direct" ? "Obrigações diretas" : `Centralizador: ${person(settlement.latest.centralizerId!)}`}</p>}
        {settlement.latest?.fromCnyMinor && <p>Conversão capturada de {formatCnyMinor(settlement.latest.fromCnyMinor)} para {formatBrlMinor(settlement.latest.toBrlCents!)} · {settlement.latest.pairReason}</p>}
        {settlement.latest && !settlement.latest.fromCnyMinor && payment?.nativeCurrency === "CNY" && <p>Escolha uma referência de câmbio em Revisar / converter acerto para liberar o registro de PIX.</p>}
      {settlement.latest&&<p>{(["BRL","CNY"] as const).flatMap(currency=>{
        const personal=claims.filter(row=>row.currency===currency&&row.outstandingMinor>0);
        const pays=personal.filter(row=>row.debtorId===data.currentUser.id).reduce((total,row)=>total+row.outstandingMinor,0);
        const receives=personal.filter(row=>row.creditorId===data.currentUser.id).reduce((total,row)=>total+row.outstandingMinor,0);
        return [pays>0?`Você paga ${signedMoney(pays,currency)}`:null,receives>0?`Você recebe ${signedMoney(receives,currency)}`:null].filter(Boolean);
      }).join(" · ")||"Sem acerto em aberto para você"}</p>}
      {ownPosition&&<p className="muted">Sua posição antes dos repasses: {signedMoney(ownPosition.obligationNativeMinor-ownPosition.ownFundingNativeMinor,payment?.nativeCurrency??"CNY")} de principal na moeda do frete e {signedMoney(ownPosition.netFeeBrlCents,"BRL")} de taxa líquida.</p>}

      <ul className="financial-claims">{orderedClaims.map(claim=>{
        const latest=settlement.latest!;
        const amount=(minor:number)=>signedMoney(minor,claim.currency);
        const participant=latest.policy==="centralized"?settlement.calculation.find(row=>row.personId===(claim.debtorId===latest.centralizerId?claim.creditorId:claim.debtorId)):undefined;
        const source=topups?.items.find(row=>row.id===latest.pairTopupId);
        return <li key={claim.id} id={`detalhe-cobranca-${claim.id}`} tabIndex={-1}>
          <div className="financial-claim-body">
            <strong>{person(claim.debtorId)} deve pagar a {person(claim.creditorId)}</strong>
            <small>{claim.outstandingMinor===0?"Acertado":claim.outstandingMinor<claim.amountMinor?"Parcialmente acertado":"Em aberto"}</small>
            <dl className="financial-claim-amounts">
              <div><dt>Emitido</dt><dd>{amount(claim.amountMinor)}</dd></div>
              <div><dt>PIX registrados</dt><dd>{amount(claim.amountMinor-claim.outstandingMinor)}</dd></div>
              <div><dt>Restante</dt><dd>{amount(claim.outstandingMinor)}</dd></div>
            </dl>
            <details><summary>Cálculo e recibos · versão {latest.sequence}</summary>
              <a href={`#cobranca-${claim.id}`}>Link desta cobrança</a>
              {latest.policy==="direct"&&<p>{claim.component==="fee"?"Parcela da taxa":claim.component==="principal"?"Parcela do principal financiado":"Ajuste após revisão"} · {amount(claim.amountMinor)}</p>}
              {participant&&<p>{person(participant.personId)} · {(participant.equivalentMicrounits/1e6).toLocaleString("pt-BR",{maximumFractionDigits:3})} unidades equivalentes · frete {signedMoney(participant.obligationNativeMinor,payment?.nativeCurrency??"CNY")} · saldo próprio aplicado {signedMoney(participant.ownFundingNativeMinor,payment?.nativeCurrency??"CNY")} · {(participant.principalMinor??0)<0?"A receber":"A pagar"} {signedMoney(Math.abs(participant.obligationNativeMinor-participant.ownFundingNativeMinor),payment?.nativeCurrency??"CNY")}. {claim.component==="net"&&participant.principalMinor!==undefined&&<>Principal líquido {signedMoney(participant.principalMinor,"BRL")} · taxa líquida {signedMoney(participant.netFeeBrlCents,"BRL")} na posição do participante.</>}</p>}
              {latest.fromCnyMinor&&<p>Conversão capturada: {formatCnyMinor(latest.fromCnyMinor)} → {formatBrlMinor(latest.toBrlCents!)} · {latest.pairReason}{source&&<> · {new Date(source.occurredAt??source.recordedAt).toLocaleDateString("pt-BR")} · <a href={`/packages/accounts?account=${encodeURIComponent(freight.pkg.accountId??"")}#recarga-${source.id}`}>Recarga de {freight.account?.account.label}</a></>}</p>}
              <p className="muted">A taxa é distribuída por unidade física em centavos. A ordem capturada e os pesos dos itens compartilhados determinam as parcelas.</p>
              {claim.receipts.length>0&&<ul>{claim.receipts.map(row=>{
                const occurred=settlement.operations.find(op=>op.id===row.operationId)?.occurredAt;
                return <li key={row.id}>{formatBrlMinor(row.appliedBrlCents)} aplicados{occurred?` · ${new Date(occurred).toLocaleString("pt-BR")}`:""}{row.reversed?" · anulado":""}{row.externalReference?` · ${row.externalReference}`:""}</li>;
              })}</ul>}
              {claim.component==="correction"&&settlement.priorReceiptIds.length>0&&<p><a href="#historico-acertos" onClick={event=>{event.preventDefault();setConsultation("history");}}>Ver recibos considerados na revisão</a></p>}
            </details>
          </div>
          {claim.currency==="BRL"&&claim.outstandingMinor>0&&<Button size="sm" variant="outline" disabled={!!error || settlement.needsReview||(!latest.fromCnyMinor&&(freight.payments.find(row=>row.id===latest.paymentId)?.nativeCurrency==="CNY"))} onClick={()=>openReceipt({claim})}>Registrar PIX</Button>}
        </li>;
      })}</ul>

        {!claims.length && <p>Nenhuma obrigação nesta versão.</p>}
    {topups?.nextAfterSequence!==null&&topups?.nextAfterSequence!==undefined&&<Button variant="ghost" size="sm" onClick={async()=>{const response=await costRequest<Topups>(`/api/hubbuy/accounts/${freight.pkg.accountId}/topups?afterSequence=${topups.nextAfterSequence}`,undefined,data.workspaceId);if(response.ok&&response.data)setTopups({...response.data,items:[...topups.items,...response.data.items]});}}>Carregar mais recargas de referência</Button>}

      </div>}
      {consultation === "calculation" && (freight.payments.length
        ? <FreightCalculationHistory freight={freight} url={url} view="calculation" />
        : <p>O cálculo por unidade fica disponível após o registro do financiamento.</p>)}
      {consultation === "history" && <div className="package-history-groups">
        <details open><summary>Movimentações e manifestos</summary>{packageHistory}</details>
        {freight.payments.length > 0 && <FreightCalculationHistory freight={freight} url={url} view="history" />}
    {freight.refunds.length>0&&<details><summary>Devoluções reais do frete</summary><ol className="financial-history">{freight.refunds.map(row=>{const operation=freight.operations.find(op=>op.id===row.operationId),reversed=freight.refundReversals.some(reverse=>reverse.refundId===row.id);return <li key={row.id}><strong>{freight.payments.find(payment => payment.id === row.paymentId)?.nativeCurrency==="BRL"?formatBrlMinor(row.nativeMinor):formatCnyMinor(row.nativeMinor)} · {row.destination==="wallet"?"Recebidos na carteira":"Recebidos fora da carteira"}{reversed?" · registro anulado":""}</strong><p>Redução de custo histórico: {formatBrlMinor(row.historicalBrlCents)} · {operation?.reason}</p>{operation?.occurredAt&&<p>Ocorrência {new Date(operation.occurredAt).toLocaleString("pt-BR")} · registro {new Date(operation.recordedAt).toLocaleString("pt-BR")} · por {person(operation.actorId)}</p>}{!reversed&&!freight.pkg.financialClosedAt&&<Button variant="ghost" size="sm" disabled={!!error} onClick={()=>openRefund(row.id)}>Anular erro de recebimento</Button>}</li>;})}</ol></details>}

        {settlement && <details id="historico-acertos"><summary>Histórico de acertos e transferências</summary><ol className="financial-history">{settlement.versions.map(version=><li key={version.id}><strong>Versão {version.sequence}{version.id===settlement.latest?.id?" · vigente":" · substituída"}</strong><p>{settlement.operations.find(op=>op.id===version.operationId)?.reason}</p>
      {version.fromCnyMinor&&version.toBrlCents&&<p>{formatCnyMinor(version.fromCnyMinor)} → {formatBrlMinor(version.toBrlCents)} · {version.pairReason}</p>}
      <details><summary>Obrigações e recibos da versão</summary><ul>{settlement.claims.filter(claim=>claim.versionId===version.id).map(claim=><li key={claim.id}>
        <p>{person(claim.debtorId)} deve pagar a {person(claim.creditorId)} · emitido {signedMoney(claim.amountMinor,claim.currency)}</p>
        {claim.receipts.length>0&&<ul>{claim.receipts.map(receipt=><li key={receipt.id}>{formatBrlMinor(receipt.appliedBrlCents)} aplicados{receipt.reversed?" · anulado":""}{settlement.priorReceiptIds.includes(receipt.id)?" · considerado na revisão vigente":""}</li>)}</ul>}
      </li>)}</ul></details></li>)}</ol><ol className="financial-history">{settlement.receipts.map(row=>{const reversed=settlement.reversals.some(reverse=>reverse.receiptId===row.id),operation=settlement.operations.find(op=>op.id===row.operationId),excess=settlement.excesses.find(item=>item.receiptId===row.id);return <li key={row.id}><strong>{person(row.debtorId)} pagou a {person(row.creditorId)} · {formatBrlMinor(row.amountBrlCents)}{reversed?" · anulado":""}{row.returnsReceiptId?" · devolução real":""}{settlement.priorReceiptIds.includes(row.id)?" · considerado na revisão vigente":""}</strong><p>{operation?.reason} · {operation?.occurredAt?new Date(operation.occurredAt).toLocaleString("pt-BR"):"Ocorrência não informada"}</p>{excess&&!excess.reversed&&<p>Excesso real: {formatBrlMinor(excess.excessBrlCents)} · devolvido {formatBrlMinor(excess.returnedBrlCents)} · {formatBrlMinor(excess.openBrlCents)} {excess.pendingReview?"em conferência":"a devolver"}{excess.compensatedBrlCents>0?` · compensado na revisão ${formatBrlMinor(excess.compensatedBrlCents)}`:""}</p>}{!reversed&&<div className="financial-actions"><Button size="sm" variant="ghost" disabled={!!error} onClick={()=>openReceipt({original:row,reverse:true})}>Anular registro</Button>{(excess?.openBrlCents??0)>0&&row.versionId===settlement.latest?.id&&<Button size="sm" variant="outline" disabled={!!error || settlement.needsReview} onClick={()=>openReceipt({original:row})}>Registrar devolução real</Button>}</div>}</li>;})}</ol></details>}
      </div>}
    </PackageSurface>
    {(action==="freight"||action==="reverse")&&<FreightForm value={value} topups={topups?.items??[]} url={url} reverse={action==="reverse"} onClose={()=>setAction(null)} onRefresh={refresh}/>}{action==="issue"&&<SettlementForm value={value} topups={topups?.items??[]} url={url} onClose={()=>setAction(null)} onRefresh={refresh}/>}{receipt&&<ReceiptForm value={value} {...receipt} url={url} onClose={closeReceipt} onRefresh={refresh} onRecorded={showReceiptSuccess}/>}
    {refundAction&&<FreightRefundForm value={value} {...refundAction} url={url} onClose={()=>setRefundAction(null)} onRefresh={refresh}/>}
  </>;
}

function formatRecordedAt(value?: Date | string | null) {
  return value ? new Date(value).toLocaleString("pt-BR") : "data indisponível";
}
