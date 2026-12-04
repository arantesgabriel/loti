"use client";
import { useState } from "react";
import { Confirm } from "../ui/surface";

/** One close decision for Escape, backdrop, X and Cancel; saving bypasses it. */
export function useDraftClose(dirty: boolean, busy: boolean, onClose: () => void) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  function requestClose(afterDiscard = onClose) {
    if (busy) return;
    if (dirty) setPending(() => afterDiscard);
    else afterDiscard();
  }
  const confirmation = <Confirm open={pending !== null} onOpenChange={open => { if (!open && !busy) setPending(null); }} title="Descartar alterações?" description="Os dados que você ainda não salvou serão perdidos." label="Descartar alterações" danger busy={busy} onConfirm={() => { const action = pending; setPending(null); action?.(); }} />;
  return { requestClose, confirmation };
}
