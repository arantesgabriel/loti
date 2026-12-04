"use client";
import { createContext, useContext, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "./button";
const FooterOutlet = createContext<HTMLElement | null>(null);

/** Keep actions beside their controller while placing them outside the scroll area. */
export function SurfaceFooter({ children }: { children: React.ReactNode }) {
  const outlet = useContext(FooterOutlet);
  return outlet ? createPortal(children, outlet) : null;
}

export function Surface({ title, subtitle, description, headingIcon, children, fixedFooter = false, open, onOpenChange, sheet = false, mobileFullScreen = false, mobileFocusHeading = false, className = "", returnFocusTo }: { title: string; subtitle?: string; description?: string; headingIcon?: React.ReactNode; children: React.ReactNode; fixedFooter?: boolean; open: boolean; onOpenChange: (open: boolean) => void; sheet?: boolean; mobileFullScreen?: boolean; mobileFocusHeading?: boolean; className?: string; returnFocusTo?: { readonly current: HTMLElement | null } }) {
  const [initialFocus] = useState<HTMLElement | null>(() => typeof document === "undefined" ? null : document.activeElement as HTMLElement);
  const returnFocus = useRef<HTMLElement | null>(initialFocus);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [footerElement, setFooterElement] = useState<HTMLElement | null>(null);
  const classes = [sheet ? "sheet" : "dialog", mobileFullScreen && "mobile-full-surface", fixedFooter && "surface-fixed-layout", className].filter(Boolean).join(" ");
  const heading = <div><Dialog.Title ref={titleRef} tabIndex={mobileFocusHeading ? -1 : undefined}>{title}</Dialog.Title>{subtitle && <p className="surface-subtitle">{subtitle}</p>}<Dialog.Description className={description ? "muted" : "sr-only"}>{description ?? title}</Dialog.Description></div>;
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal><Dialog.Overlay className="modal-overlay" /><Dialog.Content className={classes} onOpenAutoFocus={e => { const active = document.activeElement as HTMLElement; if (!(e.target as HTMLElement).contains(active)) returnFocus.current = active; if (mobileFocusHeading && window.matchMedia("(max-width: 767px)").matches) { e.preventDefault(); titleRef.current?.focus({ preventScroll: true }); } else if (mobileFocusHeading) { const field = (e.target as HTMLElement).querySelector<HTMLElement>("input,select,textarea"); if (field) { e.preventDefault(); field.focus({ preventScroll: true }); } } }} onCloseAutoFocus={e => { e.preventDefault(); const target = returnFocusTo?.current ?? returnFocus.current; if (target?.isConnected) target.focus(); }}>
    <FooterOutlet.Provider value={footerElement}><div className="surface-head">{headingIcon ? <div className="surface-heading-with-icon">{headingIcon}{heading}</div> : heading}<Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Fechar"><X size={20}/></Button></Dialog.Close></div><div className="surface-body">{children}</div>{fixedFooter && <footer ref={setFooterElement} className="surface-footer" />}</FooterOutlet.Provider>
  </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
export function Confirm({ title, description, children, onConfirm, open, onOpenChange, busy = false, disabled = false, danger = false, label = "Confirmar" }: { title: string; description: string; children?: React.ReactNode; onConfirm: () => void; open: boolean; onOpenChange: (v: boolean) => void; busy?: boolean; disabled?: boolean; danger?: boolean; label?: string }) {
  return <Surface title={title} description={description} open={open} onOpenChange={onOpenChange}>{children}<div className="form-actions"><Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancelar</Button><Button variant={danger ? "destructive" : "default"} disabled={busy || disabled} onClick={onConfirm}>{busy ? "Aguarde…" : label}</Button></div></Surface>;
}
