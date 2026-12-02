"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Calculator, ChevronRight, History } from "lucide-react";
import { PackageSurface } from "./package-surface";

export function AnimatedPackageAmount({ minor, format, currency = "BRL" }: {
  minor: number | null;
  format: (minor: number) => string;
  currency?: string;
}) {
  const visual = useRef<HTMLSpanElement>(null);
  const previous = useRef<{ minor: number | null; currency: string } | null>(null);
  const label = minor === null ? "Indisponível" : format(minor);

  useEffect(() => {
    const element = visual.current;
    if (!element) return;
    const start = previous.current;
    previous.current = { minor, currency };
    element.textContent = label;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (minor === null || start?.minor == null || start.currency !== currency || start.minor === minor || preference.matches) return;

    const from = start.minor;
    const target = minor;
    const startedAt = performance.now();
    let frame = 0;
    function tick(now: number) {
      const progress = Math.min(1, (now - startedAt) / 420);
      const eased = 1 - (1 - progress) ** 3;
      const current = Math.round(from + (target - from) * eased);
      previous.current = { minor: current, currency };
      element!.textContent = progress === 1 ? label : format(current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    function reduce() {
      if (!preference.matches) return;
      cancelAnimationFrame(frame);
      previous.current = { minor, currency };
      element!.textContent = label;
    }
    frame = requestAnimationFrame(tick);
    preference.addEventListener("change", reduce);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", reduce);
    };
  }, [currency, format, label, minor]);

  return <span className="package-animated-amount">
    <span className="package-amount-reserve">{label}</span>
    <span ref={visual} aria-hidden="true" className="package-amount-visual">{label}</span>
  </span>;
}

export function PackageConsultations({ history, onHistory, onCalculation }: {
  history?: ReactNode;
  onHistory?: () => void;
  onCalculation?: () => void;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  return <section className="package-consultations" aria-labelledby="package-consultations-title">
    <h2 id="package-consultations-title">Consultas e registros</h2>
    <div className="package-consultation-grid">
      {onCalculation && <button type="button" aria-haspopup="dialog" onClick={onCalculation}>
        <Calculator aria-hidden="true" size={17} />
        <span><strong>Memória de cálculo</strong><small>Rateios e valores por unidade</small></span>
        <ChevronRight aria-hidden="true" size={16} />
      </button>}
      <button type="button" aria-haspopup="dialog" onClick={onHistory ?? (() => setHistoryOpen(true))}>
        <History aria-hidden="true" size={17} />
        <span><strong>Histórico do pacote</strong><small>Movimentações, registros e versões</small></span>
        <ChevronRight aria-hidden="true" size={16} />
      </button>
    </div>
    {history && <PackageSurface sheet open={historyOpen} onOpenChange={setHistoryOpen} title="Histórico do pacote">
      {history}
    </PackageSurface>}
  </section>;
}
