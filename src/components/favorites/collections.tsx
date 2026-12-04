"use client";
import { useEffect, useId, useState } from "react";
import type { ClientData } from "@/lib/domain/services";
import { Surface, Confirm } from "../ui/surface";
import { Button } from "../ui/button";
import { useWorkspace } from "../workspace-provider";
import { useDraftClose } from "./use-draft-close";
export function CollectionEditor({ collection, onClose }: { collection?: ClientData["collections"][number]; onClose: () => void }) {
  const { data, busy, mutate, registerWorkspaceDraft } = useWorkspace(); const initialName = collection?.name ?? "";
  const [name, setName] = useState(initialName), [remove, setRemove] = useState(false);
  const fieldId = useId();
  const { requestClose, confirmation } = useDraftClose(name !== initialName, busy, onClose);
  useEffect(() => registerWorkspaceDraft("collection-editor", name !== initialName), [initialName, name, registerWorkspaceDraft]);
  async function save(e: React.FormEvent) { e.preventDefault(); if (await mutate("collection.save", { name }, collection?.id, collection ? "Coleção renomeada" : "Coleção criada")) onClose(); }
  return <><Surface title={collection ? "Editar coleção" : "Nova coleção"} className="favorite-editor" description={data.workspaceKind === "personal" ? "Organize seus favoritos neste espaço pessoal." : "Uma pasta sua, visível para o grupo."} open mobileFullScreen mobileFocusHeading onOpenChange={open => { if (!open) requestClose(); }}><form onSubmit={save} aria-busy={busy}><div className="favorite-field"><label htmlFor={fieldId}>Nome da coleção</label><input id={fieldId} autoComplete="off" required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Presentes" /></div><div className="form-actions"><Button type="button" variant="outline" disabled={busy} onClick={() => requestClose()}>Cancelar</Button><Button type="submit" disabled={busy || !name.trim()}>{busy ? "Salvando…" : "Salvar coleção"}</Button></div>{collection && <Button type="button" variant="ghost" className="danger-text" onClick={() => setRemove(true)}>Excluir coleção</Button>}</form></Surface>{confirmation}
  <Confirm open={remove} onOpenChange={setRemove} title="Excluir coleção?" description="Os favoritos continuam salvos e ficam sem coleção." label="Excluir coleção" danger busy={busy} onConfirm={async () => { if (await mutate("collection.delete", undefined, collection?.id, "Coleção excluída")) onClose(); }}/></>;
}
