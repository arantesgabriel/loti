"use client";

import { useState, type ReactNode } from "react";
import { ArrowDownLeft, Calculator, ChevronRight, CircleAlert, CircleCheck, History, LockKeyhole, Receipt, Truck, Wallet } from "lucide-react";
import { formatMoney } from "@/lib/domain/money";
import type { packageCostComposition } from "@/lib/domain/logistics-package-cost-composition";
import "./logistics-package-overview.css";

type Composition = ReturnType<typeof packageCostComposition>;
const colors = ["var(--package-cost-warehouse)", "#a57ca5", "#d0a65c", "var(--package-cost-international)", "#7a5d56", "var(--package-cost-customs)"];
const percentage = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export type PackageOverviewPending = {
  key: string;
  label: string;
  context: string;
  value?: ReactNode;
  action?: () => void;
  actionLabel?: string;
  tone?: "resolved" | "receivable";
};

function CostDistribution({ composition }: { composition: Composition }) {
  const { components, knownCents, complete } = composition;
  const [selection, setSelection] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const selected = selection ?? (components[3].cents ? 3 : components.findIndex(component => (component.cents ?? 0) > 0));
  const current = components[selected];
  const share = current && knownCents > 0 ? percentage.format((current.cents ?? 0) / knownCents) : null;
  let position = 0;
  const segments = knownCents > 0 ? components.flatMap((component, index) => {
    if (!component.cents) return [];
    const start = position;
    position += component.cents / knownCents * 100;
    const color = index === selected ? colors[index] : `color-mix(in srgb, ${colors[index]} 65%, var(--surface))`;
    return [{ color, start, end: position }];
  }) : [];
  const groups = [
    { label: "Até o armazém", costs: components.slice(0, 3), color: colors[0] },
    { label: "Envio internacional", costs: components.slice(3, 5), color: colors[3] },
    { label: "Receita Federal", costs: components.slice(5), color: colors[5] },
  ].map(group => ({
    ...group,
    cents: group.costs.reduce((sum, row) => sum + (row.cents ?? 0), 0),
    known: group.costs.some(row => row.cents !== null),
    noCharge: group.costs.every(row => "noCharge" in row && row.noCharge),
  }));
  return <section className="package-v22-card package-v22-distribution" aria-labelledby="package-distribution-heading" data-neutral={!segments.length}>
    <h2 id="package-distribution-heading">Distribuição do custo</h2>
    {segments.length ? <div className="package-v22-distribution-chart">
      <div className="package-v22-ring" style={{ background: `conic-gradient(${segments.map(segment => `${segment.color} ${segment.start}% ${segment.end}%`).join(", ")})` }} aria-hidden="true">
        <div><strong>{share}</strong><small>{complete ? "do custo total" : "do custo conhecido"}</small></div>
      </div>
      <div className="package-v22-cost-bar" aria-hidden="true">{groups.map(group => <span key={group.label} style={{ background: group.color, width: `${group.cents / knownCents * 100}%` }} />)}</div>
    </div> : <p className="package-v22-chart-empty">Distribuição indisponível para os valores atuais.</p>}
    <dl className="package-v22-subtotals">{groups.map(group => <div key={group.label}>
      <dt><span className="package-v22-cost-dot" style={{ background: group.color }} aria-hidden="true" />{group.label}</dt>
      <dd>{group.noCharge ? "Sem cobrança" : group.known ? formatMoney(group.cents) : "Não informado"}</dd>
    </div>)}</dl>
    <button className="package-v22-distribution-toggle" type="button" aria-expanded={expanded} aria-controls="package-distribution-components" onClick={() => setExpanded(!expanded)}>
      {expanded ? "Ocultar composição" : "Ver composição"} <ChevronRight size={15} aria-hidden="true" />
    </button>
    <ul className="package-v22-components" id="package-distribution-components" data-expanded={expanded}>
      {components.map((component, index) => <li key={component.key}>
        <button type="button" aria-pressed={selected === index} disabled={component.cents === null || !segments.length} onClick={() => setSelection(index)}>
          <span className="package-v22-cost-dot" style={{ background: colors[index] }} aria-hidden="true" />
          <span>{component.label}</span><strong>{"noCharge" in component && component.noCharge ? "Sem cobrança" : component.cents === null ? "Não informado" : formatMoney(component.cents)}</strong>
        </button>
      </li>)}
    </ul>
    {(share || !complete) && <footer>
      {share && <p className="package-v22-distribution-share">{current.label} representa {share} {complete ? "do custo total" : "do custo conhecido"}.</p>}
      {!complete && <p>A distribuição inclui os valores conhecidos.</p>}
    </footer>}
  </section>;
}

export function LogisticsPackageOverview({ composition, pending, paymentsHeading, funding, stageIndex, units, onLogistics, onHistory, onCalculation, onClosing, closureStatus }: {
  composition: Composition;
  pending: PackageOverviewPending[];
  paymentsHeading: string;
  funding: ReactNode;
  stageIndex: number;
  units: number;
  onLogistics?: () => void;
  onHistory: () => void;
  onCalculation: () => void;
  onClosing: () => void;
  closureStatus: string;
}) {
  const actions = [
    { label: "Histórico e recibos", icon: History, action: onHistory },
    { label: "Memória de cálculo", icon: Calculator, action: onCalculation },
    { label: "Encerramento financeiro", icon: LockKeyhole, action: onClosing, status: closureStatus },
  ];
  return <div className="package-v22-overview">
    <div className="package-v22-grid">
      <div className="package-v22-overview-stack">
        <section className="package-v22-card package-v22-cost" aria-labelledby="package-v22-cost-heading">
          <h2 id="package-v22-cost-heading">{composition.complete ? "Custo total" : "Custo parcial"} <Wallet size={17} aria-hidden="true" /></h2>
          <strong>{composition.hasKnownCost ? formatMoney(composition.knownCents) : "Não informado"}</strong>
          <p data-complete={composition.complete}>{composition.complete ? <CircleCheck size={14} /> : <CircleAlert size={14} />}{composition.complete ? "Custos completos" : "Só valores conhecidos"}</p>
        </section>
        <section className="package-v22-card package-v22-pending" aria-labelledby="package-v22-pending-heading">
          <h2 id="package-v22-pending-heading">{paymentsHeading}</h2>
          {pending.length ? <ul>{pending.map(row => {
            const Icon = row.tone === "resolved" ? CircleCheck : row.tone === "receivable" ? ArrowDownLeft
              : row.key === "freight" ? Truck : row.key === "customs" ? Receipt : Wallet;
            const body = <><span className="package-v22-pending-icon"><Icon size={16} aria-hidden="true" /></span><span><strong>{row.label}</strong><small>{row.context}</small></span>
              {(row.value || row.actionLabel) && <span className="package-v22-pending-value"><b>{row.value}</b>{row.actionLabel && <small>{row.actionLabel}</small>}</span>}
              {row.action && <ChevronRight size={15} aria-hidden="true" />}</>;
            return <li key={row.key} data-tone={row.tone}>{row.action ? <button type="button" onClick={row.action}>{body}</button> : <div>{body}</div>}</li>;
          })}</ul> : <p>Sem pendências financeiras.</p>}
        </section>
      </div>
      <CostDistribution composition={composition} />
      <section className="package-v22-card package-v22-logistics" aria-labelledby="package-v22-logistics-heading">
        <h2 id="package-v22-logistics-heading">Logística</h2>
        <ol aria-label="Progresso logístico">{["Preparando", "A caminho", "Recebido"].map((label, index) => <li key={label} data-completed={index < stageIndex} aria-current={index === stageIndex ? "step" : undefined}>{label}</li>)}</ol>
        <footer><span>{units} {units === 1 ? "unidade" : "unidades"}</span>{onLogistics && <button type="button" onClick={onLogistics}>Atualizar etapa</button>}</footer>
      </section>
      {funding}
    </div>
    <div className="package-v22-secondary" aria-label="Consultas e encerramento">
      {actions.map(({ label, icon: Icon, action, status }) => <button type="button" key={label} onClick={action}>
        <Icon size={16} aria-hidden="true" /><span>{label}{status && <small>{status}</small>}</span><ChevronRight size={15} aria-hidden="true" />
      </button>)}
    </div>
  </div>;
}
