"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookmarkPlus } from "lucide-react";
import { useWorkspace } from "../workspace-provider";
import { Button } from "../ui/button";
import { useGuidance } from "./onboarding-provider";
import { guidanceCopy } from "@/lib/onboarding/help-copy";

export function ContextHelp({ kind, onAction, active = false }: {
  kind: "favorites" | "purchase"; onAction: () => void; active?: boolean;
}) {
  const { state, pending, error, command, reload } = useGuidance();
  const { data, busy, switching, hasOpenEditor } = useWorkspace();
  const search = useSearchParams().toString();
  const [manual, setManual] = useState(false);
  const [closedProactive, setClosedProactive] = useState(false);
  const panelId = useId();
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (kind === "favorites" && manual) panel.current?.focus();
  }, [kind, manual]);
  const id = kind === "favorites" ? "favorites.first-action" : "purchase.first-item";
  const achieved = state?.milestones.some(m => m.milestone === (kind === "favorites" ? "M1" : "M2"));
  const proactive = !!state && !state.hasPendingInvitation && state.enrollment.cohort === "new" && state.introduction.status === "completed"
    && !achieved && state.help.find(h => h.id === id)?.effectiveProactive;
  const copy = guidanceCopy(state?.profile ?? { experience: "unspecified", usageIntent: "unspecified", revision: 0, updatedAt: null },
    { kind, shared: data.workspaceKind === "shared", populated: data.favorites.length > 0 });
  // Existing data belonging to colleagues never becomes the viewer's milestone.
  // Hints remain inline and defer to deep links and every registered editor.
  const favorites = kind === "favorites";
  if (active || busy || switching || hasOpenEditor || (!favorites && search)) return null;
  const open = manual || (proactive && !search && !closedProactive);
  function showHelp() {
    setManual(true); if (state) void command({ command: "help.reopen", helpId: id }).catch(() => {}); else void reload();
  }
  function closeHelp() {
    setManual(false);
    if (favorites) {
      setClosedProactive(true);
      trigger.current?.focus();
    }
  }
  if (!favorites && !open) return <Button variant="ghost" size="sm" onClick={showHelp}>Ajuda com Compra atual</Button>;
  return <>
    {favorites && <Button ref={trigger} className="favorites-help-trigger" variant="outline" size="icon" aria-label="Ajuda com Favoritos" title="Ajuda com Favoritos" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={open ? closeHelp : showHelp}><span aria-hidden="true">?</span></Button>}
    {open && <aside ref={panel} id={panelId} tabIndex={favorites ? -1 : undefined} className="guidance-help" aria-label={`Ajuda com ${favorites ? "Favoritos" : "Compra atual"}`}>
    <div className="guidance-help-message">
      <span className="guidance-help-icon" aria-hidden="true"><BookmarkPlus size={19} strokeWidth={1.8} /></span>
      <div className="guidance-help-copy">
        <h2>{copy.title}</h2>
        <p>{copy.description}</p>
      </div>
    </div>
    <div className="guidance-help-actions">
      <div className="guidance-help-primary">
        <Button onClick={onAction}>{kind === "favorites" ? "Adicionar favorito" : "Continuar na compra"}</Button>
        {kind === "favorites" && <Link href="/purchase">Iniciar pela Compra atual</Link>}
      </div>
      <div className="guidance-help-dismiss" role="group" aria-label="Opções da dica">
        <Button variant="ghost" size="sm" disabled={pending} onClick={() => {
          if (!state) { closeHelp(); return; }
          void command({ command: "help.set", helpId: id, proactive: false }).then(closeHelp).catch(() => {});
        }}>Dispensar esta dica</Button>
        <Button variant="ghost" size="sm" disabled={pending} onClick={() => void command({ command: "help.set", helpId: "all", proactive: false }).then(closeHelp).catch(() => {})}>Não mostrar mais dicas</Button>
      </div>
    </div>
    {error && <p className="guidance-help-error" role="alert">{error}</p>}
    </aside>}
  </>;
}
